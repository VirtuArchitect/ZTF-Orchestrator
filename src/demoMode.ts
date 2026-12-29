import { useStore } from './store'
import approvalReviewDemo from './data/approval-review-demo.json'
import { APP_VERSION } from './version'
import { fromYaml } from './utils/yaml'
import { emptyOrganization, type CredentialOrganization } from './utils/credentialOrganization'
import { deploymentConfigs, deploymentScenario, demoPipeline } from './demo/deploymentScenario'

let demoConfigOrganization = { version: 1, revision: 0, assignments: {} as Record<string, { groupId: string; purpose: string }> }
let demoCredentialOrganization: CredentialOrganization = emptyOrganization()

const DEMO_TOKEN = 'ztf-orchestrator-demo-token'
// Fixed documentation dataset date, not the time of a real infrastructure read.
const now = new Date('2026-11-02T09:30:00Z')
let demoSessions = [
  ['demo-admin', 'admin', true], ['demo-admin', 'admin', false],
  ['demo-operator', 'operator', true], ['demo-operator', 'operator', false],
  ['demo-viewer', 'viewer', false],
].map(([username, role, recentlyActive], index) => ({
  id: `${String(index + 1).repeat(8)}-1111-4111-8111-${String(index + 1).padStart(12, '0')}`,
  username: String(username), role: String(role), signedInAt: iso(100 + index * 10),
  lastActivityAt: iso(recentlyActive ? 1 : 60), expiresAt: iso(-400),
  isCurrent: false, recentlyActive: Boolean(recentlyActive),
}))

export function isDemoMode() {
  return import.meta.env.VITE_ZTF_DEMO === 'true'
}

function iso(minutesAgo: number) {
  return new Date(now.getTime() - minutesAgo * 60_000).toISOString()
}

function json(data: unknown, init: ResponseInit = {}) {
  return new Response(JSON.stringify(data), {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  })
}

async function requestJson(request: Request) {
  try {
    return await request.clone().json()
  } catch {
    return {}
  }
}

const systemChecks = [
  { name: 'State Backend', ok: true, value: 'PostgreSQL - demo dataset' },
  { name: 'Drift Detection', ok: true, value: 'Matched - pc-baseline.yml / simulated' },
  { name: 'Python 3.9+', ok: true, value: 'Python 3.11.15' },
  { name: 'pip', ok: true, value: 'pip 26.1.2 from /opt/ztf-python/lib/python3.11/site-packages' },
  { name: 'git', ok: true, value: 'git version 2.47.3' },
  { name: 'ZTF Installed', ok: true, value: 'Legacy ZTF 1.x workflow/script CLI detected' },
  { name: 'ZTF 2.x Plan/Apply', ok: true, value: 'enabled for simulated plan jobs' },
  { name: 'NKP Framework', ok: true, value: 'found' },
  { name: 'Requirements File', ok: true, value: 'requirements/prod.txt' },
]

const executions = [
  {
    id: 'demo-run-003',
    workflow: 'deploy-pc',
    type: 'workflow',
    command: '/opt/ztf-python/bin/python main.py --workflow deploy-pc -f /var/lib/ztf-orchestrator/configs/pc-deploy-demo.yml',
    status: 'success',
    returnCode: 0,
    duration: 184000,
    timestamp: iso(42),
    configFile: 'pc-deploy-demo.yml',
    configPath: '/var/lib/ztf-orchestrator/configs/pc-deploy-demo.yml',
    stdout: '[INFO] Prism Central deployment task completed successfully',
    stderr: '',
  },
  {
    id: 'demo-run-002',
    workflow: 'config-cluster',
    type: 'workflow',
    command: '/opt/ztf-python/bin/python main.py --workflow config-cluster -f /var/lib/ztf-orchestrator/configs/cluster-baseline-demo.yml',
    status: 'failed',
    returnCode: 1,
    duration: 39000,
    timestamp: iso(118),
    configFile: 'cluster-baseline-demo.yml',
    configPath: '/var/lib/ztf-orchestrator/configs/cluster-baseline-demo.yml',
    stderr: '[ERROR] credential reference pe_user was not found in global.yml',
    diagnostics: {
      category: 'credential_error',
      likelyFix: 'Confirm the credential reference exists in Global Config and has the required role.',
      evidence: '[INFO] Calling action get_creds_from_vault',
    },
  },
  {
    id: 'demo-run-001',
    workflow: 'CreateContainerPe',
    type: 'script',
    command: '/opt/ztf-python/bin/python main.py --script CreateContainerPe -f /var/lib/ztf-orchestrator/configs/container-demo.yml',
    status: 'success',
    returnCode: 0,
    duration: 16000,
    timestamp: iso(240),
    configFile: 'container-demo.yml',
    configPath: '/var/lib/ztf-orchestrator/configs/container-demo.yml',
    stdout: '[INFO] Storage container ztf-demo-container created',
    stderr: '',
  },
]

const jobs = [
  {
    id: 'demo-job-ztf2-plan',
    status: 'success',
    workflow: 'ztf2:plan',
    type: 'ztf2',
    framework: 'ztf2',
    user: 'demo-admin',
    createdAt: iso(18),
    updatedAt: iso(16),
    startedAt: iso(18),
    finishedAt: iso(16),
    returnCode: 0,
    progress: { phase: 'Completed', percent: 100, detail: 'Simulated ZTF 2.x plan generated', estimated: false, updatedAt: iso(16) },
    logs: [
      { type: 'start', data: { command: 'ztf plan --input input.yml --global-file global.yml --state state.yml --out demo-plan.json' }, ts: iso(18) },
      { type: 'stdout', data: 'Plan: 1 to add, 0 to change, 0 to destroy', ts: iso(17) },
      { type: 'done', data: { status: 'success', code: 0 }, ts: iso(16) },
    ],
    trace: {
      framework: 'ztf2',
      runtimeMode: 'ztf2_iac',
      action: 'plan',
      planId: 'demo-plan-001',
      planPath: '/var/lib/ztf-orchestrator/ztf2-projects/default/plans/demo-plan-001-plan.json',
      inputFile: 'input.yml',
      globalFile: 'global.yml',
      stateFile: 'state.yml',
      inputSha256: 'demo-input-sha256',
      globalSha256: 'demo-global-sha256',
      statePath: '/var/lib/ztf-orchestrator/ztf2-projects/default/state.yml',
      ztfVersionRef: 'v2.0.0',
    },
  },
  {
    id: 'demo-job-running',
    status: 'running',
    workflow: 'deploy-management-pc',
    type: 'workflow',
    framework: 'ztf',
    user: 'demo-admin',
    createdAt: iso(12),
    updatedAt: iso(1),
    startedAt: iso(10),
    progress: { phase: 'deploy', percent: 62, detail: 'Waiting for Prism Central VM task completion', estimated: true, updatedAt: iso(1) },
    logs: [
      { type: 'start', data: 'Demo job started', ts: iso(10) },
      { type: 'stdout', data: '[INFO] Submitting Prism Central deployment task', ts: iso(9) },
    ],
    taskIds: ['demo-prism-task-00042'],
  },
  {
    id: 'demo-job-success',
    status: 'success',
    workflow: 'deploy-pc',
    type: 'workflow',
    framework: 'ztf',
    user: 'demo-admin',
    createdAt: iso(50),
    updatedAt: iso(42),
    startedAt: iso(49),
    finishedAt: iso(42),
    returnCode: 0,
    progress: { phase: 'complete', percent: 100, detail: 'Completed without error', estimated: false, updatedAt: iso(42) },
    logs: [{ type: 'done', data: 'Completed without error', ts: iso(42) }],
    taskIds: ['demo-prism-task-00021'],
  },
  {
    id: 'demo-job-failed',
    status: 'failed',
    workflow: 'config-cluster',
    type: 'workflow',
    framework: 'ztf',
    user: 'demo-operator',
    createdAt: iso(130),
    updatedAt: iso(118),
    startedAt: iso(125),
    finishedAt: iso(118),
    returnCode: 1,
    diagnostics: {
      command: '/opt/ztf-python/bin/python main.py --workflow config-cluster -f cluster-baseline-demo.yml',
      configFile: 'cluster-baseline-demo.yml',
      configPath: '/var/lib/ztf-orchestrator/configs/cluster-baseline-demo.yml',
      stderrTail: '[ERROR] credential reference pe_user was not found in global.yml',
      category: 'credential_error',
      likelyFix: 'Confirm the credential reference exists in Global Config and has the required role.',
    },
  },
]

const driftRuns = [
  {
    id: 'demo-drift-001',
    configFile: 'pc-baseline-demo.yml',
    workflow: 'config-pc',
    status: 'drifted',
    baseline: 'last_applied',
    observedLabel: 'Prism Central demo state',
    appliedExecutionId: 'demo-run-003',
    summary: { matched: 18, changed: 1, missing: 0, unexpected: 1, total: 20 },
    findings: [
      { path: 'clusters.DEV_LAB.ntp_servers_list[1]', status: 'changed', desired: '1.pool.ntp.org', observed: 'time.demo.local' },
      { path: 'clusters.DEV_LAB.categories.owner', status: 'unexpected', desired: null, observed: 'lab-team' },
    ],
    timestamp: iso(35),
    user: 'demo-admin',
    trigger: 'scheduled',
    policyId: 'demo-drift-policy-001',
    message: 'Simulated drift found in Prism Central baseline',
  },
]

const driftPolicies = [
  {
    id: 'demo-drift-policy-001',
    name: 'Nightly PC baseline drift',
    workflow: 'config-pc',
    script: '',
    configFile: 'pc-baseline-demo.yml',
    configContent: '',
    baseline: 'last_applied',
    currentStateContent: '',
    notifyOn: 'drift_or_unknown',
    cronExpr: '0 22 * * 1-5',
    enabled: true,
    createdAt: iso(1440),
    nextRun: new Date(now.getTime() + 5 * 60 * 60_000).toISOString(),
    lastRun: iso(35),
    lastStatus: 'drifted',
    type: 'drift_check',
  },
]

const schedules = [
  {
    id: 'demo-schedule-001',
    name: 'Nightly drift check',
    workflow: 'config-pc',
    script: '',
    configFile: 'pc-baseline-demo.yml',
    configContent: 'clusters: {}',
    cronExpr: '0 22 * * 1-5',
    enabled: true,
    createdAt: iso(1440),
    nextRun: new Date(now.getTime() + 5 * 60 * 60_000).toISOString(),
    lastRun: iso(1380),
    lastStatus: 'success',
  },
]

const approvals = [
  {
    id: 'demo-approval-change-review', workflow: 'config-cluster', configFile: 'demo-cluster-ntp.yml',
    configContent: 'clusters:\n  192.0.2.10:\n    name: SIMULATED-CLUSTER\n    ntp_servers_list: [192.0.2.21]\n',
    requestedBy: 'demo-operator', requestedAt: iso(5),
    expiresAt: new Date(now.getTime() + 24 * 60 * 60_000).toISOString(),
    status: 'pending', decidedBy: null, decidedAt: null,
    notes: 'SIMULATED offline approval comparison. Fictional data. No target collection or execution.',
    pipelineId: null, jobId: null, changeReview: approvalReviewDemo,
  },
  {
    id: 'demo-approval-ztf2',
    workflow: 'ztf2:apply',
    configFile: 'input.yml',
    configContent: 'domains:\n  lab:\n    data: {}\n    resources: {}\n    outputs: {}\n',
    requestedBy: 'demo-operator',
    requestedAt: iso(15),
    expiresAt: new Date(now.getTime() + 24 * 60 * 60_000).toISOString(),
    status: 'pending',
    decidedBy: null,
    decidedAt: null,
    notes: 'Simulated approval for the exact ZTF 2.x plan artifact.',
    pipelineId: null,
    jobId: null,
    metadata: {
      planId: 'demo-plan-001',
      inputSha256: 'demo-input-sha256',
      globalSha256: 'demo-global-sha256',
      statePath: '/var/lib/ztf-orchestrator/ztf2-projects/default/state.yml',
    },
  },
  {
    id: 'demo-approval-001',
    workflow: 'deploy-management-pc',
    configFile: 'pod-management-deploy-demo.yml',
    configContent: 'pc_deploy: demo',
    requestedBy: 'demo-operator',
    requestedAt: iso(20),
    expiresAt: new Date(now.getTime() + 24 * 60 * 60_000).toISOString(),
    status: 'pending',
    decidedBy: null,
    decidedAt: null,
    notes: 'Simulated approval request for demo mode.',
    pipelineId: null,
    jobId: 'demo-job-running',
  },
]

const configs: Record<string, string> = {
  'pc-deploy-demo.yml': 'pc_deploy:\n  pc_name: pc-demo\n  cluster_ip: pe-demo.example.invalid\n  pe_credential: pe_user\n',
  'cluster-baseline-demo.yml': 'clusters:\n  pe-demo.example.invalid:\n    name: DEV_LAB\n    pe_credential: pe_user\n',
  'input.yml': 'domains:\n  lab:\n    data: {}\n    resources: {}\n    outputs: {}\n',
  'global.yml': 'vault_to_use: local\nip_allocation_method: static\nvaults:\n  local:\n    credentials:\n      pe_user:\n        username: admin\n        password: <demo-secret>\n',
}


const studioDemoTasks = [{"id": "ChangeDefaultAdminPasswordPe", "category": "Initial access", "action": "ChangeDefaultAdminPasswordPe", "keys": ["new_pe_admin_credential"]}, {"id": "AcceptEulaPe", "category": "EULA & Pulse", "action": "config-cluster", "keys": ["eula", "enable_pulse"]}, {"id": "UpdatePulsePe", "category": "EULA & Pulse", "action": "config-cluster", "keys": ["enable_pulse"]}, {"id": "AddNameServersPe", "category": "Networking", "action": "config-cluster", "keys": ["name_servers_list"]}, {"id": "AddNtpServersPe", "category": "Networking", "action": "config-cluster", "keys": ["ntp_servers_list"]}, {"id": "UpdateDsip", "category": "Networking", "action": "config-cluster", "keys": ["dsip"]}, {"id": "HaReservation", "category": "Availability", "action": "config-cluster", "keys": ["ha_reservation"]}, {"id": "RebuildCapacityReservation", "category": "Availability", "action": "config-cluster", "keys": ["enable_rebuild_reservation"]}, {"id": "CreateContainerPe", "category": "Storage", "action": "config-cluster", "keys": ["containers"]}, {"id": "SetPrismLoginTitlePe", "category": "Prism settings", "action": "SetPrismLoginTitlePe", "keys": ["prism_login_title"]}, {"id": "RegisterToPc", "category": "PC registration", "action": "config-cluster", "keys": []}]
const studioDemoPipeline = {id: "demo-pipeline-001", name: "Post-deployment baseline (simulated)", steps: [{workflow: "config-cluster", configFile: "cluster-baseline-demo.yml"}], studioHash: "demo-0"}
const demoHash = (content: string) => {let hash=2166136261; for (const char of content) hash=Math.imul(hash ^ char.charCodeAt(0),16777619); return `demo-${hash >>> 0}`}

const upgradeDemoAssessments: Record<string, unknown>[] = []
let upgradeDemoInventory: Record<string, unknown> | null = null

function demoUpgradeAssessment(input: Record<string, unknown>) {
  const inventory = input.inventory && typeof input.inventory === 'object'
    ? input.inventory as Record<string, unknown> : {}
  return {
    id: `demo-upgrade-${Date.now()}`, status: 'review', readOnly: true,
    summary: { review: 1, unknown: 0, clear: 0, blocked: 0, warning: 0, total: 1 },
    inventory: { ...inventory, clusterName: typeof inventory.clusterName === 'string' ? inventory.clusterName : 'Example' }, targets: input.targets || {},
    context: input.context || {}, generatedAt: new Date().toISOString(), rulesVersion: 'demo', phases: [],
    findings: [{ id: 'demo-review', title: 'Simulated readiness review', status: 'review', severity: 'info',
      component: 'upgrade-plan', message: 'Demonstration data only.', guidance: 'Review actual target evidence outside this static demo.',
      evidence: [], source: { label: 'Simulated example', url: '' } }],
  }
}

function demoStoreSeed() {
  const state = useStore.getState()
  state.setAuth(DEMO_TOKEN, { username: 'demo-admin', role: 'admin' })
  state.setSystemChecks(systemChecks, true)
  state.setSettings({
    ztfPath: '/opt/zerotouch-framework',
    ztf1Enabled: true,
    ztf2Enabled: true,
    ztf2Path: '/opt/zerotouch-framework-2x',
    ztf2Command: 'ztf',
    ztf2ProjectDir: '/var/lib/ztf-orchestrator/ztf2-projects/default',
    nkpPath: '/var/lib/ztf-orchestrator/nkp-zerotouch-framework',
    pythonPath: '/opt/ztf-python/bin/python',
    configDir: '/var/lib/ztf-orchestrator/configs',
    activeProfileId: 'demo-lab',
    connectionProfiles: [{
      id: 'demo-lab',
      name: 'DEV_LAB Demo',
      description: 'Simulated connection defaults for the public static demo',
      environment: 'lab',
      prismCentral: {
        endpoint: 'https://pc-demo.local:9440',
        credentialRef: 'pc_user',
        remoteCredentialRef: 'remote_pc_credentials',
        defaultPcVersion: 'pc.2024.3',
        enableObjects: false,
        enableNke: true,
        enableFlow: true,
        enableNetworkController: false,
      },
      foundationCentral: {
        endpoint: 'https://foundation-demo.local:9440',
        credentialRef: 'foundation_central',
        apiKeyRef: 'foundation_api_key',
        aosUrl: 'https://mirror.demo.local/aos.qcow2',
        hypervisorType: 'kvm',
        hypervisorUrl: 'https://mirror.demo.local/ahv.iso',
        foundationVersion: 'demo',
      },
      prismElement: {
        defaultClusterVip: 'pe-demo.example.invalid',
        peCredentialRef: 'pe_user',
        cvmCredentialRef: 'cvm_credential',
        storageContainer: 'ztf-demo-container',
        networkName: 'vlan-30',
      },
      ncm: {
        endpoint: 'https://ncm-demo.local',
        credentialRef: 'ncm_user',
        projectName: 'Demo Project',
        accountName: 'NTNX_LOCAL_AZ',
      },
      directory: {
        domain: 'demo.local',
        ldapUrl: 'ldaps://ad.demo.local',
        serviceAccountCredentialRef: 'service_account_credential',
        defaultGroups: 'Demo-Ops,Demo-Admins',
      },
      ipam: {
        method: 'static',
        infobloxHost: '',
        credentialRef: 'infoblox_user',
        dnsView: 'default',
        networkView: 'default',
      },
      defaults: {
        dnsServers: 'dns1.example.invalid,dns2.example.invalid',
        ntpServers: '0.pool.ntp.org,1.pool.ntp.org',
        timezone: 'Europe/London',
        siteCode: 'DEV',
      },
    }],
  })
}

function okAction(message: string, extra: Record<string, unknown> = {}) {
  return json({ ok: true, demo: true, message, ...extra })
}

const DEMO_INSTALLED_BUILD = {
  version: APP_VERSION,
  versionTag: `v${APP_VERSION}`,
  installedIdentity: `v${APP_VERSION} / demo-build`,
  sourceRef: `v${APP_VERSION}`,
  commit: 'demo-build',
  buildDate: '2026-08-25',
  containerImage: `ghcr.io/virtuarchitect/ztf-orchestrator:v${APP_VERSION}`,
  updatePackageId: 'demo-update-package',
  appliedUpdate: {},
}

const nativeFoundationDemoPhases = [
  ['architecture_boundary', 'Architecture Boundary', 'implemented_foundation', 'Defines ownership, safety boundaries, and artifact rules for native Foundation work.', 'Intent model validation'],
  ['intent_model', 'Intent Model', 'implemented_foundation', 'Validates multi-site, provider, cluster, deployment type, node, and role intent.', 'Read-only discovery preview'],
  ['read_only_discovery', 'Read-Only Discovery', 'implemented_foundation', 'Normalizes operator-supplied inventory and reconciles discovery-style facts without contacting providers.', 'Plan and approval binding'],
  ['plan_approval_binding', 'Plan And Approval Binding', 'implemented_foundation', 'Creates deterministic plan, intent, discovery, approval, and evidence metadata for future execution gating.', 'Imaging-only controlled UAT readiness'],
  ['imaging_only_uat', 'Imaging-Only UAT', 'implemented_readiness_gate', 'Builds image, network, secret, discovery, and per-node imaging plans with execution blocked.', 'First bounded mutating adapter UAT'],
  ['hci_cluster_create_uat', 'HCI Cluster Create UAT', 'implemented_planning_graph', 'Builds HCI formation and post-create validation previews without creating clusters.', 'Controlled HCI cluster-create adapter UAT'],
  ['multi_site_multi_cluster', 'Multi-Site And Multi-Cluster', 'implemented_planning_graph', 'Builds site waves, cluster waves, policy, evidence packs, reservations, scheduler, and recovery reviews.', 'Validated per-site concurrency and recovery UAT'],
  ['compute_storage_topology', 'Compute-Only And Storage-Only', 'implemented_planning_graph', 'Builds topology-specific support and validation previews for HCI, compute-only, storage-only, and mixed clusters.', 'Version-specific topology support validation'],
  ['production_hardening', 'Production Hardening', 'implemented_read_only_hardening', 'Builds adapter registry, allow-list, runtime admission, queue, job-state, restart/resume, backup/restore, and review-packet controls.', 'Future explicit mutating enablement change after controlled UAT'],
] as const

async function demoResponse(request: Request) {
  const url = new URL(request.url)
  const path = url.pathname.replace(/^\/ZTF-Orchestrator(?=\/)/, '')
  const method = request.method.toUpperCase()

  if (path === '/health') return json({ status: 'healthy', version: APP_VERSION, installed: DEMO_INSTALLED_BUILD, storage: 'demo', ztf: { installed: true } })
  if (!path.startsWith('/api/')) return null
  const deploymentResponse = await deploymentScenario.response(request)
  if (deploymentResponse) return deploymentResponse

  if (path === '/api/access/admin/bulk' && method === 'GET') return json({
    document: { version: 1, revision: 0, profiles: [
      { id: 'viewer', name: 'Viewer', role: 'viewer', capabilities: ['clusters.view', 'history.view'] },
      { id: 'operator', name: 'Operator', role: 'operator', capabilities: ['clusters.view', 'history.view', 'pipeline.execute', 'requests.create', 'drafts.create', 'jobs.cancel_own'] },
    ], assignments: {} },
    clusters: [{ id: 'demo-cluster', name: 'HCI-CLUSTER-01 (simulated)', datacenter: 'Example Datacentre', datacenterId: 'demo-dc', executionReady: false }],
    catalogueFingerprint: 'simulated-read-only-catalogue',
  })
  if (path === '/api/access/admin' && method === 'GET') return json({
    policy: {version:1,revision:0,scopes:[],assignments:{},bindings:[]},
    users: [{id:'demo-operator',username:'demo-operator',role:'operator'},{id:'demo-viewer',username:'demo-viewer',role:'viewer'}],
    pipelines: [{id:'demo-pipeline-001',name:'Post-deployment baseline (simulated)'}], requests:[],drafts:[],runs:[],
  })
  if (path === '/api/access/workspace' && method === 'GET') return json({
    user: useStore.getState().user || {username:'demo-viewer',role:'viewer'}, capabilities:[],scopes:[],pipelines:[],runs:[],requests:[],recovery:[],drafts:[],
  })
  if (path.startsWith('/api/access/')) return json({error:'Access changes and delegated execution require a connected authorised backend. Demo metadata is illustrative only.'},{status:403})

  if (path === '/api/operations/fleet' && method === 'GET') return json({
    revision: 0, collectedAt: iso(0), summary: { clusters: 1, needsReview: 0, activeJobs: 0, pendingApprovals: 0 },
    clusters: [{ id: 'demo-cluster-01', name: 'HCI-CLUSTER-01', datacenter: 'DC-A', owner: 'Infrastructure team',
      state: 'Saved definition', needsReview: false, activeJobIds: [], pendingApprovalIds: [], deploymentStatus: 'not_recorded',
      pipeline: { id: studioDemoPipeline.id, name: studioDemoPipeline.name, source: 'saved_definition', completedStages: 0, totalStages: studioDemoPipeline.steps.length },
      recoveryRun: null, evidence: { state: 'not_checked', ageSeconds: null, message: 'No PE readback is collected in the static demo.' },
      nextReview: { title: 'Review the linked configuration pipeline', detail: 'Simulated saved definition.', target: 'pipeline', recordId: studioDemoPipeline.id } }],
  })
  if (path === '/api/operations/fleet/checks' && method === 'POST') {
    const body = await requestJson(request)
    if (Object.keys(body).some(k => !['clusterIds', 'revision'].includes(k)) || body.revision !== 0 || !Array.isArray(body.clusterIds)
        || body.clusterIds.length !== 1 || body.clusterIds[0] !== 'demo-cluster-01') return json({error:'Refresh the simulated fleet and choose its managed cluster.'},{status:400})
    return json({ revision: 0, checkedAt: iso(0), scope: 'saved_records_only', results: [{ id: 'demo-cluster-01', name: 'HCI-CLUSTER-01', datacenter: 'DC-A', checks: [
      { id: 'pipeline', label: 'Saved pipeline link', status: 'pass', detail: 'The simulated linked definition exists. No execution is submitted.' },
      { id: 'baseline', label: 'PE observation baseline', status: 'review', detail: 'The demo has no independently verified cluster baseline.' },
      { id: 'live', label: 'Action-specific live checks', status: 'not_checked', detail: 'Simulated records only. No infrastructure or vault is contacted; no credential is resolved.' },
    ] }] })
  }
  if (path === '/api/operations' && method === 'GET') return json({
    version: 1, revision: 0, collectedAt: iso(0),
    clusters: [{ id: 'demo-cluster-01', name: 'HCI-CLUSTER-01', datacenter: 'DC-A', owner: 'Infrastructure team',
      peEndpoint: 'https://pe.example.com:9440', peCredential: 'pe_monitor', expectedUuid: '', expectedNodes: [],
      configFiles: ['cluster-baseline-demo.yml'], pipelineId: 'demo-pipeline-001', recoveryProfileId: 'demo-recovery-profile',
      updatedAt: iso(20), observationFresh: false }],
    attention: { 'demo-review': { id: 'demo-review', title: 'Illustrative job requires review', detail: 'Simulated post-configuration result', status: 'open', owner: 'Infrastructure team', notes: 'Demonstration only; no target was contacted.', updatedAt: iso(10) } },
    jobs: [], recoveryProfiles: [{ id: 'demo-recovery-profile', name: 'HCI-CLUSTER-01', revision: 1, reviewed: false, drifted: false }],
    recoveryRuns: [], pipelines: [{ id: 'demo-pipeline-001', name: 'Post-deployment baseline (simulated)' }],
  })
  if (path === '/api/operations/clusters/demo-cluster-01/workspace' && method === 'GET') return json({
    collectedAt: iso(0), clusters: [{ id: 'demo-cluster-01', name: 'HCI-CLUSTER-01', datacenter: 'DC-A' }],
    cluster: { id: 'demo-cluster-01', name: 'HCI-CLUSTER-01', datacenter: 'DC-A', owner: 'Infrastructure team', nodeCount: 0, configFiles: ['cluster-baseline-demo.yml'], observedStatus: 'unknown' },
    pipeline: { id: studioDemoPipeline.id, name: studioDemoPipeline.name, source: 'saved_definition', completedStages: 0,
      stages: studioDemoPipeline.steps.map((step, index) => ({ ...step, index, status: 'not_recorded', jobId: '' })) },
    recoveryProfile: { id: 'demo-recovery-profile', name: 'HCI-CLUSTER-01', reviewed: false }, recoveryRun: null,
    deployment: null, jobs: [], approvals: [], nextAction: { title: 'Review the linked configuration pipeline', detail: 'Simulated saved definition. No infrastructure action is available from this workspace.', target: 'pipeline', recordId: studioDemoPipeline.id },
  })
  if (path.startsWith('/api/operations')) return json({ error: 'Operational record changes and PE collection require a connected authorized backend. Demo data is illustrative only.' }, { status: 403 })

  if (path === '/api/auth/login') {
    return json({ token: DEMO_TOKEN, user: { username: 'demo-admin', role: 'admin' } })
  }
  if (path === '/api/auth/logout') return okAction('Demo session reset.')
  if (path === '/api/auth/activity') return okAction('Console activity report simulated.')
  if (path === '/api/auth/sessions') return json({
    sessions: demoSessions, observedAt: iso(0), recentActivityWindowSeconds: 300,
    summary: {
      uniqueUsers: new Set(demoSessions.map(s => s.username)).size, totalSessions: demoSessions.length,
      recentlyActiveUsers: new Set(demoSessions.filter(s => s.recentlyActive).map(s => s.username)).size,
      recentlyActiveSessions: demoSessions.filter(s => s.recentlyActive).length,
    },
  })
  if (path.startsWith('/api/auth/sessions/') && method === 'DELETE') {
    demoSessions = demoSessions.filter(s => s.id !== path.split('/').pop())
    return okAction('Session revocation simulated. Examples reset on reload.', { currentSession: false })
  }
  if (path === '/api/system/check') return json({
    checks: systemChecks,
    ztfInstalled: true,
    ztf2Installed: true,
    ztf2: {
      enabled: true,
      installed: true,
      compatible: true,
      layout: 'ztf-2.x',
      path: '/opt/zerotouch-framework-2x',
      command: 'ztf',
      projectDir: '/var/lib/ztf-orchestrator/ztf2-projects/default',
      message: 'ZTF 2.x plan/apply CLI layout detected',
      requiredRef: 'v2.0.0',
    },
  })
  if (path === '/api/ztf2/status') return json({
    enabled: true,
    installed: true,
    compatible: true,
    layout: 'ztf-2.x',
    path: '/opt/zerotouch-framework-2x',
    command: 'ztf',
    projectDir: '/var/lib/ztf-orchestrator/ztf2-projects/default',
    repoUrl: 'https://github.com/nutanixdev/zerotouch-framework.git',
    message: 'ZTF 2.x plan/apply CLI layout detected',
    requiredRef: 'v2.0.0',
  })
  if (path === '/api/ztf2/install' && method === 'POST') {
    const lines = [
      { type: 'step', data: 'Using demo ZeroTouch Framework 2.x checkout.' },
      { type: 'stdout', data: 'Installing ZTF 2.x package into the configured runtime...' },
      { type: 'stdout', data: 'ztf --help' },
      { type: 'done', data: 'ZeroTouch Framework 2.x installed successfully!' },
    ]
    return new Response(lines.map(line => `data: ${JSON.stringify(line)}\n\n`).join(''), {
      headers: { 'Content-Type': 'text/event-stream' },
    })
  }
  if (path === '/api/install' && method === 'POST') {
    const lines = [
      { type: 'step', data: 'Using demo ZeroTouch Framework 1.x checkout.' },
      { type: 'stdout', data: 'Installing Python dependencies...' },
      { type: 'done', data: 'ZeroTouch Framework installed successfully!' },
    ]
    return new Response(lines.map(line => `data: ${JSON.stringify(line)}\n\n`).join(''), {
      headers: { 'Content-Type': 'text/event-stream' },
    })
  }
  if (path === '/api/health/details') {
    return json({
      status: 'healthy',
      storage: 'postgres',
      version: APP_VERSION,
      installed: DEMO_INSTALLED_BUILD,
      database: { configured: true, location: 'postgresql://demo:***@postgres:5432/ztf_orchestrator' },
      jobs: { workers: 1, queued: 0, running: 1, recent: jobs.length },
    })
  }
  if (path === '/api/visibility/summary') {
    return json({
      operations: { queued: 0, running: 1, failed: 1, longRunning: 0, totalJobs: jobs.length },
      governance: { pendingApprovals: 1, driftedChecks: 1, unknownBaselines: 0, latestDriftStatus: 'drifted' },
      schedules: { enabled: 1, total: 1, nextRun: schedules[0].nextRun, lastFailed: null },
      storage: {
        backend: 'postgres',
        databaseConfigured: true,
        databaseLocation: 'postgresql://demo:***@postgres:5432/ztf_orchestrator',
        lastBackup: { filename: 'ztf-demo-backup-20260813.sql', size: 82491, createdAt: iso(90) },
        backupWarning: 'OK',
      },
      deployment: { ztfInstalled: true, nkpInstalled: true, nkpProfiles: 1, generatedNkpConfigs: 2, nkpBinaries: 1, availableNkpBinaries: 1, defaultNkpBinary: 'nkp-linux-amd64-demo' },
      evidence: { total: 2, latestStatus: 'ready', latestAt: iso(45), latestProfile: 'DEV_LAB Demo', ready: 1, blocked: 0, needsReview: 1 },
    })
  }
  if (path === '/api/executions') return method === 'DELETE' ? okAction('Execution history clear simulated.') : json(executions)
  if (path.startsWith('/api/jobs/')) {
    if (path.endsWith('/cancel')) return json({ ...jobs[0], status: 'cancelled', finishedAt: iso(0) })
    if (method === 'DELETE') return okAction('Job delete simulated.')
  }
  if (path === '/api/jobs') {
    if (method === 'POST') {
      const body = await requestJson(request)
      const action = String(body.ztf2Action || body.action || 'plan')
      return json({
        id: `demo-job-${Date.now()}`,
        status: 'queued',
        workflow: body.framework === 'ztf2' ? `ztf2:${action}` : String(body.workflow || body.script || 'demo-workflow'),
        type: body.framework === 'ztf2' ? 'ztf2' : body.script ? 'script' : 'workflow',
        framework: body.framework || 'ztf',
        user: 'demo-admin',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        trace: body.framework === 'ztf2' ? {
          framework: 'ztf2',
          runtimeMode: 'ztf2_iac',
          action,
          workflowTemplate: String(body.workflowTemplate || ''),
          planId: `demo-plan-${Date.now()}`,
          planPath: '/var/lib/ztf-orchestrator/ztf2-projects/default/plans/demo-plan-workflow.json',
          statePath: '/var/lib/ztf-orchestrator/ztf2-projects/default/state.yml',
        } : undefined,
        demo: true,
      }, { status: 202 })
    }
    return json([...deploymentScenario.jobs(), ...jobs])
  }
  if (path.startsWith('/api/jobs?') || path === '/api/jobs/') return json(jobs)
  if (path === '/api/drift') return method === 'DELETE' ? okAction('Drift history clear simulated.') : json(driftRuns)
  if (path === '/api/drift/check') {
    const body = await requestJson(request)
    if (body.baseline === 'live_pe') return json({
      ...driftRuns[0], id: `demo-live-pe-${Date.now()}`, configFile: String(body.configFile || ''),
      baseline: 'live_pe', status: 'unknown', observedLabel: 'Simulated live Prism Element',
      findings: [], summary: { matched: 0, changed: 0, missing: 0, unexpected: 0, unknown: 0, total: 0 },
      message: 'Static demo only. No Prism Element settings were collected.',
    })
    return json(driftRuns[0])
  }
  if (path === '/api/drift/policies') {
    if (method === 'POST') return json({ ...driftPolicies[0], id: `demo-drift-policy-${Date.now()}` }, { status: 201 })
    return json(driftPolicies)
  }
  if (/^\/api\/drift\/policies\/[^/]+\/run-now$/.test(path)) return json({ success: true, run: driftRuns[0] })
  if (path.startsWith('/api/drift/policies/')) return okAction('Drift policy update simulated.')
  if (path === '/api/approvals/collect-baseline') return json({ error: 'Static demo only. No cluster is connected and no current settings are collected. Use an installed instance for verified readback.' }, { status: 409 })
  if (path === '/api/approvals/review-preview') return json({ error: 'Static demo only. Inspect the simulated comparison in Approvals. No review packet is created from your inputs.' }, { status: 409 })
  if (path === '/api/approvals') {
    if (method === 'POST') {
      const body = await requestJson(request)
      if (body.review) return json({ error: 'Static demo only. No approval request is saved. Inspect the simulated comparison already listed.' }, { status: 409 })
      return json({ ...approvals[1], id: `demo-approval-${Date.now()}` }, { status: 201 })
    }
    return json(approvals)
  }
  if (/^\/api\/approvals\/[^/]+\/(approve|reject)$/.test(path)) return okAction('Approval decision simulated.')
  if (path.startsWith('/api/approvals/')) return okAction('Approval update simulated.')
  if (path === '/api/schedules') {
    if (method === 'POST') return json({ ...schedules[0], id: `demo-schedule-${Date.now()}` }, { status: 201 })
    return json(schedules)
  }
  if (path.includes('/run-now')) return okAction('Schedule run simulated.')
  if (path.startsWith('/api/schedules/')) return okAction('Schedule update simulated.')
  if (path === '/api/configs') return json(Object.entries({ ...configs, ...deploymentConfigs }).map(([name, content]) => ({
    name, size: new TextEncoder().encode(content).length, modified: iso(90),
  })))
  if (path.startsWith('/api/configs/')) {
    const parts = path.split('/')
    const name = decodeURIComponent(parts[3] || '')
    if (name in deploymentConfigs) return method === 'GET'
      ? json({ name, content: deploymentConfigs[name], sha256: demoHash(deploymentConfigs[name]), simulated: true })
      : json({ error: 'The ATLAS simulation examples are read-only.' }, { status: 405 })
    if (path.endsWith('/backups')) return json([{ version: 1, modified: new Date(iso(120)).getTime() / 1000, size: new TextEncoder().encode(configs[name] || '').length }])
    if (path.includes('/restore/')) return okAction('Config restore simulated.')
    if (method === 'DELETE') return okAction('Config delete simulated.')
    if (method === 'PUT' || method === 'POST') return okAction('Config save simulated.', { name })
    return json({ name, content: configs[name] || '# Demo config placeholder\n', sha256: demoHash(configs[name] || '') })
  }
  if (path === '/api/config-organization') {
    if (method === 'PUT') {
      const value = await requestJson(request)
      if (value.revision !== demoConfigOrganization.revision) return json({ error: 'Grouping changed. Reload before saving.' }, { status: 409 })
      demoConfigOrganization = { version: 1, revision: demoConfigOrganization.revision + 1, assignments: value.assignments as Record<string, { groupId: string; purpose: string }> }
    }
    return json({ ...demoConfigOrganization, groups: demoCredentialOrganization.groups })
  }
  if (path === '/api/credential-organization') {
    if (method === 'PUT') {
      const value = await requestJson(request) as CredentialOrganization
      if (value.revision !== demoCredentialOrganization.revision) return json({ error: 'Grouping changed. Reload before saving.' }, { status: 409 })
      demoCredentialOrganization = { ...value, revision: demoCredentialOrganization.revision + 1 }
    }
    return json(demoCredentialOrganization)
  }
  if (path === '/api/reviewed-objects') return json({ approvalRequired: false, plans: [], unsupportedCreationActions: ['Other actions are unsupported'], coverage: [
    { entity: 'PC AHV VM', check: 'verify-or-create', update: 'description; exact-object name; powered-off resource increases and separately acknowledged reductions; v3 spec_version or v4.0 ETag required' },
    { entity: 'PC cluster VLAN subnet', check: 'verify-or-create', update: 'description or name only; v3 spec_version or v4.0 ETag required' },
    { entity: 'PC user category', check: 'verify-or-create; exact PC-wide USER key/value pairs; v4.0 required', update: 'description only; PC-wide acknowledgement, v4.0 + ETag required' },
    { entity: 'PC disk / ISO image', check: 'verify-or-create; exact SHA256, size, type and placement; PC-wide acknowledgement and v4.0 required', update: 'description or name only; PC-wide acknowledgement, checksum, v3 spec_version or v4.0 ETag required' },
    { entity: 'Regular VPC / security policies / recovery policies', check: 'explicit v3 verify-or-create; PC 2024.2.0.5+ response evidence required', update: 'v3 description or exact-object name; routing and policy changes remain manual' },
    { entity: 'NCM / IAM / other product provisioning', check: 'separate contract required', update: 'no generic overwrite or whole-pipeline replay' },
    { entity: 'Other entities/properties', check: 'See installed scope matrix', update: 'unsupported' },
  ] })
  if (path === '/api/reviewed-objects/plan') {
    const input = await requestJson(request)
    const intent = input.intent || {}
    return json({ id: 'simulated-plan', actor: 'demo-admin', state: 'simulated', expiresAt: Date.now() / 1000 + 900, approvalId: '', jobId: null,
      plan: { objectUuid: intent.entity_uuid || intent.image_uuid || intent.category_uuid || intent.subnet_uuid || intent.vm_uuid || '00000000-0000-4000-8000-000000000003', decision: 'SIMULATED_PREVIEW', etag: 'simulated-etag', approvalRequired: false,
        intent, version: ['pc-v3-rename', 'pc-v3-vm-resize'].includes(intent.operation) ? 7 : intent.operation === 'pc-v3-description' ? 6 : 5, before: intent.operation === 'pc-v3-vm-resize' ? { num_sockets: 1, num_vcpus_per_socket: 1, memory_size_mib: 2048 } : ['pc-vm-sizing', 'pc-vm-resize'].includes(intent.operation) ? { numSockets: 1, numCoresPerSocket: 1, memorySizeBytes: 2147483648 } : ['pc-v3-rename', 'pc-vm-rename', 'pc-vlan-rename', 'pc-image-rename'].includes(intent.operation) ? { name: intent.expected_name } : { description: 'Simulated original description' }, after: intent.operation === 'pc-v3-vm-resize' ? { num_sockets: intent.num_sockets, num_vcpus_per_socket: intent.num_cores_per_socket, memory_size_mib: intent.memory_size_mib } : ['pc-vm-sizing', 'pc-vm-resize'].includes(intent.operation) ? { numSockets: intent.num_sockets, numCoresPerSocket: intent.num_cores_per_socket, memorySizeBytes: Number(intent.memory_size_mib) * 1048576 } : ['pc-v3-rename', 'pc-vm-rename', 'pc-vlan-rename', 'pc-image-rename'].includes(intent.operation) ? { name: intent.new_name } : { description: intent.description || '' },
        impact: 'Simulated illustration only. No target read, approval or execution is performed in the public demo.' } }, { status: 201 })
  }
  if (path.startsWith('/api/reviewed-objects/')) return json({ error: 'The public demo never approves, applies or reconciles real updates. Use the installed console.' }, { status: 403 })
  if (path === '/api/ahv-uplink-migration/credentials') {
    const global = fromYaml(configs['global.yml']) as { vaults?: { local?: { credentials?: Record<string, { username?: unknown }> } } }
    return json({ check: 'declaration_only', simulated: true,
      references: Object.entries(global.vaults?.local?.credentials || {}).map(([reference, entry]) => ({
        reference, username: typeof entry.username === 'string' ? entry.username : '',
      })) })
  }
  if (path === '/api/global-config') {
    if (method === 'PUT' || method === 'POST') return okAction('Global config save simulated.')
    return json({ content: configs['global.yml'] })
  }
  if (path === '/api/settings') {
    if (method === 'PUT' || method === 'POST') return okAction('Settings save simulated.')
    return json(useStore.getState().settings)
  }
  if (path === '/api/settings/test-connection') return okAction('Connection test simulated.', { status: 'ok' })
  if (path === '/api/execute') {
    const body = await requestJson(request)
    return json({
      id: `demo-job-${Date.now()}`,
      status: 'queued',
      workflow: String(body.workflow || body.script || 'demo-workflow'),
      type: body.script ? 'script' : 'workflow',
      user: 'demo-admin',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      demo: true,
    }, { status: 202 })
  }
  if (path === '/api/yaml-studio/context') return json({tasks: studioDemoTasks, groups: demoCredentialOrganization.groups, references: [{name: 'pe_user', groupId: ''}], pipelines: [studioDemoPipeline], referenceCheck: 'simulated_declaration_only'})
  if (path === '/api/yaml-studio/handoff') {
    const body = await requestJson(request)
    const task = studioDemoTasks.find(t => t.id === body.taskId)
    const filename = String(body.filename || '')
    if (!task || !configs[filename] || body.contentHash !== demoHash(configs[filename]) || body.pipelineHash !== studioDemoPipeline.studioHash) return json({error: 'Simulated file or pipeline changed. Reload and review.'}, {status: 409})
    if (studioDemoPipeline.steps.some(step => step.workflow === task.action && step.configFile === filename)) return json({error: 'Step already present.'}, {status: 409})
    studioDemoPipeline.steps.push({workflow: task.action, configFile: filename}); studioDemoPipeline.studioHash = `demo-${studioDemoPipeline.steps.length}`
    return json({executionStarted: false, stepCount: studioDemoPipeline.steps.length})
  }
  if (path === '/api/yaml-studio/validate') {
    const body = await requestJson(request)
    const content = String(body.content || '')
    const errors = content.trim() ? [] : ['YAML content is required.']
    if (body.taskId) {
      let syntaxValid = true
      let shapeValid = false
      try { const parsed = fromYaml(content) as {clusters?: Record<string, {name?: string; pe_credential?: string}>}; const rows = Object.values(parsed?.clusters || {}); shapeValid = rows.length === 1 && !!rows[0].name && rows[0].pe_credential === 'pe_user' } catch { syntaxValid = false }
      if (!syntaxValid || !shapeValid) errors.push('Simulated check: use one named cluster with the pe_user demo reference.')
      return json({valid: !errors.length, syntaxValid, shapeValid, contentHash: demoHash(content), references: [{name: 'pe_user', status: shapeValid ? 'found' : 'not_found'}], errors, warnings: ['SIMULATION ONLY: sample shape checks; no backend task validation, authentication or live preflight.'], livePreflight: 'not_run'}, {status: errors.length ? 400 : 200})
    }
    return json({ kind: String(body.kind || 'workflow-config'), valid: errors.length === 0, errors, warnings: ['Demo validation checks YAML shape only.'], rootType: content.trim().startsWith('-') ? 'list' : 'mapping' }, { status: errors.length ? 400 : 200 })
  }
  if (path === '/api/yaml-studio/save') {
    const body = await requestJson(request)
    if (body.taskId) {
      const filename = String(body.filename || ''), content = String(body.content || '')
      if (body.expectedHash !== (configs[filename] ? demoHash(configs[filename]) : '')) return json({error: 'Demo file changed. Open for review.'}, {status: 409})
      configs[filename] = content
      demoConfigOrganization = {...demoConfigOrganization, revision: demoConfigOrganization.revision + 1, assignments: {...demoConfigOrganization.assignments, [filename]: {groupId: String(body.groupId || ''), purpose: 'Post-configuration'}}}
      return json({filename, contentHash: demoHash(content), validation: {valid: true, syntaxValid: true, shapeValid: true, references: [{name: 'pe_user', status: 'found'}], errors: [], warnings: ['Saved in simulated browser memory only.']}})
    }
    return json({ filename: String(body.filename || 'demo.yaml'), validation: { valid: true, errors: [], warnings: ['Saved in demo memory only.'] } })
  }
  if (path === '/api/yaml-studio/export') {
    return new Response(new Blob(['Demo export bundle. No infrastructure data is included.\n'], { type: 'application/zip' }), {
      headers: { 'Content-Type': 'application/zip', 'Content-Disposition': 'attachment; filename="ztf-demo-export.zip"' },
    })
  }
  if (path === '/api/appliance/status') {
    return json({
      detected: true,
      runtime: { status: 'healthy', version: APP_VERSION, installed: DEMO_INSTALLED_BUILD, ztfCompatible: true, message: 'Legacy ZTF 1.x workflow/script CLI detected' },
      hostLayout: { status: 'demo', visible: 7, expected: 7, message: 'Simulated appliance host layout' },
      checks: [{ name: 'Demo appliance', ok: true, status: 'ok', value: 'static GitHub Pages demo', message: 'No host access in demo mode' }],
      containerPaths: { nkpBundles: '/var/lib/ztf-orchestrator/bundles', nkpFramework: '/var/lib/ztf-orchestrator/nkp-zerotouch-framework', ztfFramework: '/opt/zerotouch-framework' },
    })
  }
  if (path === '/api/appliance/artifacts') return json({ artifacts: [], summary: { total: 0, verified: 0, archived: 0, expiring: 0, expired: 0, pending: 0 } })
  if (path === '/api/appliance/updates/control') return json({ available: false, maintenance: false, operation: null, message: 'Guided host updates are unavailable in this simulated demo. No appliance is modified.' })
  if (path === '/api/appliance/updates') {
    return json({
      current: { version: APP_VERSION, installed: DEMO_INSTALLED_BUILD, containerImage: DEMO_INSTALLED_BUILD.containerImage, requestPath: '/var/lib/ztf-orchestrator/appliance_update_request.json' },
      updates: [],
      staged: null,
      allowedRepositories: ['virtuarchitect/ztf-orchestrator', 'nutanixdev/zerotouch-framework', 'virtuarchitect/nkp-zerotouch-framework'],
      targets: [{ id: 'ztf-orchestrator', label: 'ZTF-Orchestrator', defaultRepo: 'VirtuArchitect/ZTF-Orchestrator', defaultPath: '' }],
    })
  }
  if (path.startsWith('/api/appliance/')) return okAction('Appliance action simulated.')
  if (path === '/api/ztf/compatibility') return json({
    installed: true,
    compatible: true,
    layout: 'legacy-1.x',
    entrypoint: 'main.py',
    requiredRef: 'v1.5.2',
    message: 'Legacy ZTF 1.x workflow/script CLI detected',
    defaultMode: 'legacy-workflows',
    runtimes: {
      ztf1: { enabled: true, compatible: true, layout: 'legacy-1.x', path: '/opt/zerotouch-framework' },
      ztf2: { enabled: true, compatible: true, layout: 'ztf-2.x', path: '/opt/zerotouch-framework-2x', command: 'ztf', projectDir: '/var/lib/ztf-orchestrator/ztf2-projects/default' },
    },
    supportedModes: [
      { id: 'legacy-workflows', label: 'ZTF 1.x legacy workflows', available: true, description: 'Runs python main.py workflow and script commands through the existing catalog.' },
      { id: 'ztf2-iac', label: 'ZTF 2.x plan/apply mode', available: true, description: 'Runs separate ztf plan/apply/refresh/destroy projects with approval-bound apply.' },
    ],
  })
  if (path === '/api/nkp/status') return json({ installed: true, path: '/var/lib/ztf-orchestrator/nkp-zerotouch-framework', repoUrl: 'https://github.com/VirtuArchitect/nkp-zerotouch-framework.git', script: 'scripts/zt.sh', safePhases: ['validate', 'prepare', 'generate'], configs: ['air-gapped.example.yaml'] })
  if (path === '/api/nkp/profiles') return json([{ id: 'demo-profile', name: 'DEV_LAB Demo', environment: 'lab', createdAt: iso(500), updatedAt: iso(60), status: 'ready' }])
  if (path.startsWith('/api/nkp/')) return okAction('NKP action simulated.')
  if (path === '/api/validation-evidence') return json([
    {
      id: 'demo-evidence-native-foundation-001',
      source: 'native-foundation',
      type: 'native-foundation-review-packet',
      status: 'blocked',
      workflow: 'native-foundation-deploy',
      executionStatus: 'planning_only',
      configFile: 'native-foundation-deploy.yml',
      createdAt: iso(35),
      createdBy: 'demo-operator',
      notes: 'Simulated native Foundation review packet for HCI, compute, and storage-only planning.',
      readiness: { status: 'blocked', score: 0 },
      schemaValidation: { status: 'pass' },
      metadata: {
        nativeFoundationPacketId: 'native-foundation-review-demo001',
        nativeFoundationPhase: 'full_deployment',
        nativeFoundationExecutionAuthorizationCarriedPersistenceGateStatus: 'blocked',
        nativeFoundationExecutionAuthorizationCarriedPersistenceGateEvidence: 'Generate execution authorization records with carried authorization-persistence provenance before mutating enablement can be considered.',
        nativeFoundationExecutionAuthorizationCarriedPersistenceRecordCount: 0,
        nativeFoundationExecutionAuthorizationMissingCarriedPersistenceRecordCount: 1,
      },
    },
    { id: 'demo-evidence-001', source: 'nkp', profileId: 'demo-profile', status: 'ready', createdAt: iso(45), createdBy: 'demo-admin', notes: 'Simulated evidence package for public demo.' },
  ])
  if (path.startsWith('/api/validation-evidence/')) return okAction('Validation evidence action simulated.')
  if (path === '/api/recovery') {
    if (method !== 'GET') return json({ error: 'Recovery writes and execution are disabled in the static demo.' }, { status: 403 })
    return json({
      datacenters: [
        { id: 'demo-dc-a', name: 'DC-A', foundationEndpoint: 'http://foundation-a.example.com:8000', notes: 'Illustrative recovery prerequisites only.', prerequisites: { network: 'reviewed', images: 'reviewed', credentials: 'needs_review', dnsNtp: 'reviewed', backupAccess: 'needs_review' } },
        { id: 'demo-dc-b', name: 'DC-B', foundationEndpoint: 'http://foundation-b.example.com:8000', notes: 'Illustrative secondary datacenter.', prerequisites: { network: 'needs_review', images: 'needs_review', credentials: 'needs_review', dnsNtp: 'needs_review', backupAccess: 'needs_review' } },
      ],
      profiles: [{ id: 'demo-recovery-profile', name: 'HCI-CLUSTER-01', datacenterId: 'demo-dc-a', kind: 'existing', deploymentConfigFile: 'foundation-vm-demo.yml', pipelineId: 'demo-pipeline-001', revision: 1, reviewed: false, drifted: false }],
      runs: [],
    })
  }
  if (path.startsWith('/api/recovery/')) return json({ error: 'Recovery detail, changes and execution require a connected authorised backend. Demo records are illustrative only.' }, { status: 403 })
  if (path === '/api/pipelines/actions') return json({ actions: ['config-cluster', 'pod-config', 'initial-host-cvm-password-setup', 'ChangeDefaultAdminPasswordPe', 'CreateLocalUsersPe', 'SetPrismLoginTitlePe'].map(id => ({ id, available: true, reason: '' })) })
  if (path === '/api/pipelines') return json([demoPipeline, {...studioDemoPipeline, createdAt: iso(800), updatedAt: iso(90)}])
  if (path.startsWith('/api/pipelines/')) return okAction('Pipeline action simulated.')
  if (path === '/api/parallel-runs') return json([])
  if (path.startsWith('/api/parallel-runs')) return okAction('Parallel run action simulated.')
  if (path === '/api/users') return json([{ username: 'demo-admin', role: 'admin' }, { username: 'demo-operator', role: 'operator' }, { username: 'demo-viewer', role: 'viewer' }])
  if (path.startsWith('/api/users/')) return okAction('User action simulated.')
  if (path === '/api/audit-log') return json([{ ts: iso(5), level: 'INFO', msg: 'demo_started', event: 'demo', user: 'demo-admin', action: 'demo.started', details: { mode: 'simulated' } }])
  if (path === '/api/native-foundation/phases') return json({
    workflow: 'native-foundation-deploy',
    contractVersion: 'native-foundation-adapter-contract/v1.8.4-readonly',
    readOnly: true,
    mutatingActionsEnabled: false,
    currentReleaseMarker: APP_VERSION,
    currentExecutionMode: 'planning_only',
    supportedReadinessPhases: ['compute_storage_topology', 'hci_cluster_create', 'imaging_only', 'multi_site'],
    summary: {
      phaseCount: nativeFoundationDemoPhases.length,
      implementedPhaseCount: nativeFoundationDemoPhases.length,
      mutatingEnabledPhaseCount: 0,
      currentBoundary: 'Static demo data only. Real Dell iDRAC Redfish deployment requires appliance runtime gates and a configured local adapter command.',
    },
    phases: nativeFoundationDemoPhases.map(([id, name, status, operatorOutcome, nextGate], order) => ({
      id,
      name,
      order,
      status,
      readOnly: true,
      mutatingActionsEnabled: false,
      operatorOutcome,
      evidenceRequired: [`${id}_review`],
      nextGate,
    })),
  })
  if (path === '/api/native-foundation/provider-adapters') return json({
    workflow: 'native-foundation-deploy',
    contractVersion: 'native-foundation-adapter-contract/v1.8.4-readonly',
    adapterInterfaceVersion: 'native-foundation-provider-adapter/v1.8.4-readonly',
    readOnly: true,
    mutatingActionsEnabled: false,
    fullDeploymentReady: false,
    canRunFullDeployment: false,
    realDeploymentAdapter: {
      enabled: false,
      commandConfigured: false,
      ready: false,
      commandName: '',
      blockedReason: 'Static demo only. Enable the appliance/container adapter command before full Native Foundation deployment.',
    },
    status: 'blocked',
    canLoadAdapters: false,
    providersInIntent: ['dell_idrac_redfish'],
    providerAdapters: [{
      providerId: 'dell_idrac_redfish',
      status: 'implemented_controlled_uat_read_only',
      readOnly: true,
      mutatingActionsEnabled: false,
      fullDeploymentReady: false,
      deploymentBlockedReasons: ['Static demo only. Use the appliance/container runtime with the bundled Native Foundation adapter command for controlled-UAT deployment.'],
      realDeploymentAdapter: {
        enabled: false,
        commandConfigured: false,
        ready: false,
        commandName: '',
        blockedReason: 'Static demo only. Enable the appliance/container adapter command before full Native Foundation deployment.',
      },
      readOnlyDiscovery: true,
      adapterFamily: 'redfish',
      vendor: 'Dell iDRAC',
      serviceRoot: '/redfish/v1/',
      environmentControls: {
        liveDiscovery: 'ZTF_NATIVE_FOUNDATION_ENABLE_DELL_IDRAC_DISCOVERY=true',
        mutatingUat: 'ZTF_NATIVE_FOUNDATION_ENABLE_DELL_IDRAC_MUTATION=true',
      },
      controlledUatMutatingOperations: ['power_control', 'boot_order', 'image_mount'],
      supportedReadOnlyPhases: ['discovery_preview', 'provider_adapter_manifest', 'redfish_service_root_probe'],
      supportedMutatingPhases: [],
      operations: [
        { operationId: 'discover_inventory', label: 'Discover hardware inventory', mutating: false, status: 'implemented_read_only', readOnly: true, mutatingActionsEnabled: false, requiredEvidence: ['provider_discovery_uat'] },
        { operationId: 'image_mount', label: 'Image mount or virtual media', mutating: true, status: 'blocked_mutating', readOnly: true, mutatingActionsEnabled: false, requiredEvidence: ['image_source_verified', 'power_boot_uat'] },
        { operationId: 'image_nodes', label: 'Node imaging orchestration', mutating: true, status: 'blocked_mutating', readOnly: true, mutatingActionsEnabled: false, requiredEvidence: ['imaging_uat'] },
      ],
      evidenceRequired: ['redfish_discovery_uat', 'hardware_support_record', 'network_path_verified'],
    }],
    requiredEnvironment: {
      liveDiscovery: 'ZTF_NATIVE_FOUNDATION_ENABLE_DELL_IDRAC_DISCOVERY=true',
      mutatingUat: 'ZTF_NATIVE_FOUNDATION_ENABLE_DELL_IDRAC_MUTATION=true',
    },
  })
  if (path === '/api/upgrade-advisor/inventory') {
    const input = await requestJson(request)
    const tlsVerification = Object.fromEntries((['pe', 'pc'] as const).filter(kind => input[`${kind}Endpoint`]).map(kind => [kind, input[`${kind}VerifyTls`] !== false]))
    const securityWarnings = Object.entries(tlsVerification).filter(([, verified]) => !verified).map(([kind]) => `${kind.toUpperCase()}: Certificate verification disabled; server identity was not verified.`)
    upgradeDemoInventory = { id: 'demo-inventory', clusterName: 'Example', components: { aos: '7.3.0', ahv: 'Nutanix 10.3.0' }, collectedAt: new Date().toISOString(), unknownComponents: ['prismCentral', 'ncc', 'lcm', 'foundation', 'firmware'], errors: [], readOnly: true, tlsVerification, securityWarnings }
    return json(upgradeDemoInventory)
  }
  if (path === '/api/upgrade-advisor/assess') {
    const input = await requestJson(request)
    return json({ ...demoUpgradeAssessment(input), ...(input.inventorySnapshotId === upgradeDemoInventory?.id ? { inventoryCollection: upgradeDemoInventory } : {}) })
  }
  if (path === '/api/upgrade-advisor/assessments') {
    if (method === 'GET') return json({ assessments: upgradeDemoAssessments })
    const input = await requestJson(request)
    const inventoryCollection = input.inventorySnapshotId === upgradeDemoInventory?.id ? upgradeDemoInventory : null
    const assessment = { ...demoUpgradeAssessment(input), ...(inventoryCollection ? { inventoryCollection } : {}) }
    const record = { id: assessment.id, clusterName: assessment.inventory.clusterName, status: assessment.status, createdAt: assessment.generatedAt, createdBy: 'demo-admin', assessment, assessmentInput: input, inventoryCollection }
    upgradeDemoAssessments.unshift(record)
    return json(record, { status: 201 })
  }
  if (path.startsWith('/api/upgrade-advisor/assessments/')) return json(upgradeDemoAssessments.find(item => item.id === path.split('/').pop()) || { error: 'Not found' })
  if (path === '/api/upgrade-advisor/export') return json({ error: 'Static demo assessments are not live evidence exports.' }, { status: 400 })
  if (path.startsWith('/api/upgrade-advisor/')) return json({ version: 'demo', name: 'Demo upgrade rules', description: 'Read-only simulated advisory data', phases: [], rules: [], sourcePacks: [], readOnly: true })
  if (path === '/api/maintenance/database-backups') return json({ backups: [{ filename: 'ztf-demo-backup-20260813.sql', size: 82491, createdAt: iso(90) }] })
  if (path.startsWith('/api/maintenance/database-backups')) return okAction('Database maintenance action simulated.')

  return json([])
}

export function installDemoMode() {
  if (!isDemoMode() || typeof window === 'undefined') return
  demoStoreSeed()
  const originalFetch = window.fetch.bind(window)
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = input instanceof Request ? input : new Request(input, init)
    const response = await demoResponse(request)
    if (response) return response
    return originalFetch(input, init)
  }
}
