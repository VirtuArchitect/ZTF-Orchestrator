FROM postgres:16-bookworm AS postgres-client

FROM node:22-slim AS ui-build

WORKDIR /ui

COPY package.json package-lock.json ./
RUN npm ci

COPY index.html connectivity.html vite.config.ts vite.connectivity.config.ts tsconfig.json tsconfig.app.json tsconfig.node.json tailwind.config.js postcss.config.js ./
COPY public ./public
COPY src ./src

RUN npm run build

FROM python:3.11-slim

LABEL maintainer="ZTF-Orchestrator maintainers"
LABEL application="ZTF-Orchestrator"
LABEL io.ztf.appliance-update-protocol="1"

ARG ZTF_REPO_URL=https://github.com/nutanixdev/zerotouch-framework.git
ARG ZTF_REF=v1.5.2
ARG ZTF2_REPO_URL=https://github.com/nutanixdev/zerotouch-framework.git
ARG ZTF2_REF=v2.0.0
ARG ZTF2_BAKE=true
ARG ZTF_ORCHESTRATOR_VERSION=v1.8.5-rc1
ARG ZTF_BUILD_COMMIT=
ARG ZTF_BUILD_DATE=
ARG ZTF_ORCHESTRATOR_IMAGE=

ENV PYTHONUNBUFFERED=1
ENV PYTHONDONTWRITEBYTECODE=1
ENV ZTF_ORCHESTRATOR_VERSION=${ZTF_ORCHESTRATOR_VERSION}
ENV ZTF_BUILD_COMMIT=${ZTF_BUILD_COMMIT}
ENV ZTF_BUILD_DATE=${ZTF_BUILD_DATE}
ENV ZTF_ORCHESTRATOR_IMAGE=${ZTF_ORCHESTRATOR_IMAGE}
ENV ZTF_DATA_DIR=/var/lib/ztf-orchestrator
ENV ZTF_PATH=/opt/zerotouch-framework
ENV ZTF2_PATH=/opt/zerotouch-framework-2x
ENV ZTF2_COMMAND=/opt/ztf2-python/bin/ztf
ENV ZTF_NKP_PATH=/var/lib/ztf-orchestrator/nkp-zerotouch-framework
ENV ZTF_PYTHON=/opt/ztf-python/bin/python
ENV ZTF_PORT=5001

# Fail before installing runtimes if an old .env/build argument labels new source
# as another release. Commit-stamped builds remain available for registry CI.
COPY package.json /tmp/ztf-orchestrator-package.json
COPY scripts/validate_build_identity.py /tmp/validate_build_identity.py
RUN python /tmp/validate_build_identity.py \
    --package /tmp/ztf-orchestrator-package.json \
    --version "${ZTF_ORCHESTRATOR_VERSION}" --commit "${ZTF_BUILD_COMMIT}"

# ============================================================================
# Install system packages
# ============================================================================

RUN apt-get update && \
    apt-get install -y --no-install-recommends \
        git \
        curl \
        ca-certificates \
        build-essential \
        libssl-dev \
        postgresql-client && \
    rm -rf /var/lib/apt/lists/*

# ============================================================================
# Create service user
# ============================================================================

RUN useradd -r -s /usr/sbin/nologin -d /var/lib/ztf-orchestrator ztf-svc && \
    mkdir -p \
        /var/lib/ztf-orchestrator \
        /var/log/ztf-orchestrator \
        /opt/zerotouch-framework \
        /opt/zerotouch-framework-2x \
        /opt/ztf2-python && \
    chown -R ztf-svc:ztf-svc \
        /var/lib/ztf-orchestrator \
        /var/log/ztf-orchestrator \
        /opt/zerotouch-framework \
        /opt/zerotouch-framework-2x \
        /opt/ztf2-python

# ============================================================================
# Working directory
# ============================================================================

WORKDIR /app

# ============================================================================
# Clone ZTF repository and install legacy runtime requirements
# ============================================================================

RUN git clone --depth 1 --branch "${ZTF_REF}" \
    "${ZTF_REPO_URL}" \
    /opt/zerotouch-framework && \
    rm -rf /opt/zerotouch-framework/.git

RUN if [ "${ZTF2_BAKE}" = "true" ]; then \
        git clone --depth 1 --branch "${ZTF2_REF}" "${ZTF2_REPO_URL}" /opt/zerotouch-framework-2x && \
        rm -rf /opt/zerotouch-framework-2x/.git; \
    fi

# ZTF v1.5.x ships a pip-compiled requirements file with an upstream developer
# file:// path for calm-dsl. Patch that path to the bundled wheel and install
# ZTF into its own venv. Keeping ZTF isolated avoids conflicts with Flask and
# other Orchestrator runtime dependencies.
COPY scripts/prepare_ztf_requirements.py /tmp/prepare_ztf_requirements.py
COPY scripts/patch_ztf_runtime.py /tmp/patch_ztf_runtime.py
COPY scripts/ztf_verification_errors.py /tmp/ztf_verification_errors.py
COPY pe_login_title.py /tmp/pe_login_title.py
COPY scripts/ztf_set_prism_login_title_pe.py /tmp/ztf_set_prism_login_title_pe.py
COPY pe_local_users.py /tmp/pe_local_users.py
COPY pe_tls.py /tmp/pe_tls.py
COPY scripts/ztf_create_local_users_pe.py /tmp/ztf_create_local_users_pe.py
COPY scripts/ztf_pe_postconfig.py /tmp/ztf_pe_postconfig.py
COPY scripts/ztf_existing_entities.py /tmp/ztf_existing_entities.py
COPY scripts/ztf_pc_category_guard.py /tmp/ztf_pc_category_guard.py
COPY scripts/ztf_pc_image_guard.py /tmp/ztf_pc_image_guard.py
COPY scripts/ztf_pc_v3_checks.py /tmp/ztf_pc_v3_checks.py

RUN python /tmp/prepare_ztf_requirements.py

RUN python /tmp/patch_ztf_runtime.py

RUN python -m venv /opt/ztf-python && \
    /opt/ztf-python/bin/pip install --no-cache-dir --upgrade pip && \
    /opt/ztf-python/bin/pip install --no-cache-dir -r /tmp/ztf-requirements.txt && \
    /opt/ztf-python/bin/pip install --no-cache-dir ntnx-iam-py-client==4.0.1 && \
    /opt/ztf-python/bin/pip install --no-cache-dir --no-deps -r /tmp/ztf-calm-requirements.txt

RUN python -m venv /opt/ztf2-python && \
    if [ "${ZTF2_BAKE}" = "true" ]; then \
        /opt/ztf2-python/bin/pip install --no-cache-dir --upgrade pip && \
        /opt/ztf2-python/bin/pip install --no-cache-dir /opt/zerotouch-framework-2x; \
    fi

# ============================================================================
# Install orchestrator requirements after ZTF runtime packages
# ============================================================================

COPY requirements.txt .

RUN pip install --no-cache-dir -r requirements.txt

# ============================================================================
# Copy application files
# ============================================================================

COPY . /app
COPY --from=ui-build /ui/dist /app/dist
RUN chmod +x /app/scripts/native_foundation_ztf_site_deploy_adapter.py

# ============================================================================
# Permissions
# ============================================================================

RUN chown -R ztf-svc:ztf-svc /app /opt/zerotouch-framework /opt/zerotouch-framework-2x /opt/ztf-python /opt/ztf2-python

# ============================================================================
# Runtime user
# ============================================================================

# Match the appliance database major. A newer pg_dump can emit settings that
# PostgreSQL 16 cannot restore even when the backup itself succeeds.
COPY --from=postgres-client /usr/lib/postgresql/16/bin/pg_dump /usr/local/bin/pg_dump
COPY --from=postgres-client /usr/lib/postgresql/16/bin/pg_restore /usr/local/bin/pg_restore
RUN pg_dump --version | grep -E 'PostgreSQL\) 16\.' && \
    pg_restore --version | grep -E 'PostgreSQL\) 16\.'

# Packaged appliances permit reviewed workflow application. Explicit host false
# overrides retain planning mode; approvals and target verification still apply.
ENV ZTF_AHV_UPLINK_MIGRATION_ENABLED=true
ENV ZTF_CREATE_VIRTUAL_SWITCH_ENABLE_MUTATION=true
ENV ZTF_DARE_ENABLE_MUTATION=true
ENV ZTF_VS0_MTU_ENABLE_MUTATION=true

USER ztf-svc

# ============================================================================
# Expose port
# ============================================================================

EXPOSE 5001

# ============================================================================
# Healthcheck
# ============================================================================

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
    CMD curl -f http://localhost:5001/health || exit 1

# ============================================================================
# Start application
# ============================================================================

CMD ["python", "server.py"]
