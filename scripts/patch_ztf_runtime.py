import ast
import os
from pathlib import Path


RUNTIME_ROOT = Path(os.environ.get("ZTF_RUNTIME_ROOT", "/opt/zerotouch-framework"))


def _runtime_path(relative_path: str) -> Path:
    return RUNTIME_ROOT / relative_path


def _replace_once(path: Path, old: str, new: str, label: str) -> None:
    text = path.read_text()
    if new in text:
        print(f"Patch already present in {path}")
        return
    if old not in text:
        raise SystemExit(f"Expected {label} block not found in {path}")
    path.write_text(text.replace(old, new))
    print(f"Patched {path}")


def patch_pc_entity_list() -> None:
    path = _runtime_path("framework/scripts/python/helpers/pc_entity_v3.py")
    old = """        if kwargs.pop("sort_order", None):
            payload["sort_order"] = kwargs.pop("sort_order")
        if kwargs.pop("sort_attribute", None):
            payload["sort_attribute"] = kwargs.pop("sort_attribute")
        if kwargs.pop("filter", None):
            payload["filter"] = kwargs.pop("filter")
"""
    new = """        sort_order = kwargs.pop("sort_order", None)
        if sort_order:
            payload["sort_order"] = sort_order
        sort_attribute = kwargs.pop("sort_attribute", None)
        if sort_attribute:
            payload["sort_attribute"] = sort_attribute
        filter_criteria = kwargs.pop("filter", None)
        if filter_criteria:
            payload["filter"] = filter_criteria
"""
    _replace_once(path, old, new, "PcEntity.list")


def patch_pc_vm_payload_name() -> None:
    path = _runtime_path("framework/scripts/python/helpers/v3/vm.py")
    old = """        cluster_name = kwargs["cluster_name"]
        payload = self.get_pc_vm_payload()
"""
    new = """        cluster_name = kwargs["cluster_name"]
        payload = self.get_pc_vm_payload()
        payload["spec"]["name"] = kwargs["name"]
"""
    _replace_once(path, old, new, "VM payload")


def patch_deploy_pc_cvm_credential_fallback() -> None:
    path = _runtime_path("framework/scripts/python/pe/deploy_pc.py")
    old = """                        cvm_credential = cluster_details.get("cvm_credential")
"""
    new = """                        cvm_credential = cluster_details.get("cvm_credential") or self.data.get("cvm_credential")
"""
    _replace_once(path, old, new, "DeployPC CVM credential")


def patch_cvm_pc_metadata_download_check() -> None:
    for path in [
        _runtime_path("framework/scripts/python/helpers/cvm/ssh_cvm.py"),
        _runtime_path("framework/scripts/python/helpers/ssh_cvm.py"),
    ]:
        text = path.read_text()
        old = "if not self.file_exists(file_path) and not self.file_exists(metadata_file_url):"
        new = "if not self.file_exists(file_path) or not self.file_exists(metadata_file_path):"
        if new in text:
            print(f"Patch already present in {path}")
            continue
        if old not in text:
            raise SystemExit(f"Expected metadata download check block not found in {path}")
        path.write_text(text.replace(old, new))
        print(f"Patched {path}")


def patch_windows_log_cleanup() -> None:
    path = _runtime_path("framework/helpers/general_utils.py")
    old = """def delete_file_util(file_path: str) -> None:
    \"\"\"
    Function to delete a file if it exists.

    Args:
        file_path (str): Path to the file to delete.
    \"\"\"
    if os.path.exists(file_path):
        os.remove(file_path)
"""
    new = """def delete_file_util(file_path: str) -> None:
    \"\"\"
    Function to delete a file if it exists.

    Args:
        file_path (str): Path to the file to delete.
    \"\"\"
    if os.path.exists(file_path):
        try:
            os.remove(file_path)
        except PermissionError:
            logger.warning(f\"Skipping deletion of active or locked file {file_path!r}\")
"""
    _replace_once(path, old, new, "Windows-safe log cleanup")


def patch_pc_config_preserves_sessions() -> None:
    path = _runtime_path("framework/scripts/python/pc/configure_pc.py")
    old = """        self.data = deepcopy(data)
        self.global_data = deepcopy(global_data) if global_data else {}
"""
    new = """        self.data = data
        self.global_data = global_data or {}
"""
    _replace_once(path, old, new, "PcConfig session preservation")


def patch_pc_v4_batch_retry() -> None:
    path = _runtime_path("framework/scripts/python/helpers/pc_batch_op_v4.py")
    text = path.read_text()
    if "def _submit_batch_with_retry" in text:
        print(f"Patch already present in {path}")
        return
    text = text.replace(
        "import uuid\n",
        "import time\nimport uuid\n",
    )
    helper = """

def _submit_batch_with_retry(batch_api, batch_spec, attempts: int = 3):
    last_error = None
    for attempt in range(1, attempts + 1):
        try:
            return batch_api.submit_batch(async_req=False, body=batch_spec)
        except Exception as exc:
            last_error = exc
            message = str(exc)
            retryable = (
                "503" in message
                or "SERVICE UNAVAILABLE" in message
                or "upstream connect error" in message
                or "connection failure" in message
                or "reset before headers" in message
            )
            if not retryable or attempt == attempts:
                raise
            delay = min(2 ** attempt, 10)
            logger.warning(
                f"Retryable Prism Central v4 batch failure on attempt {attempt}/{attempts}: {exc}. "
                f"Retrying in {delay}s"
            )
            time.sleep(delay)
    raise last_error
"""
    anchor = "\n\ndef get_task_uuid_list(api_response_list: List) -> List:\n"
    if anchor not in text:
        raise SystemExit(f"Expected batch task helper anchor not found in {path}")
    text = text.replace(anchor, helper + anchor)
    text = text.replace(
        """        api_response_list = self.batch_api.submit_batch(
                async_req=False, body=batch_spec
            )
""",
        """        api_response_list = _submit_batch_with_retry(self.batch_api, batch_spec)
""",
    )
    path.write_text(text)
    print(f"Patched {path}")


def patch_pe_role_mapping_optional_directory() -> None:
    path = _runtime_path("framework/scripts/python/pe/create/create_rolemapping_pe.py")
    _replace_once(
        path,
        '        authn_payload = cluster_details.get("directory_services")\n',
        '        authn_payload = cluster_details.get("directory_services") or {}\n',
        "optional PE directory services",
    )
    _replace_once(
        path,
        """f"'{cluster_ip}/ {cluster_details['cluster_info']['name']}'")""",
        """f"'{cluster_info}'")""",
        "optional PE cluster name in directory warning",
    )


def patch_register_to_pc_verification() -> None:
    path = _runtime_path("framework/scripts/python/pe/other_ops/register_pe_to_pc.py")
    helper = Path(__file__).with_name("ztf_verification_errors.py")
    _runtime_path("framework/helpers/verification_errors.py").write_text(
        helper.read_text(encoding="utf-8"), encoding="utf-8",
    )
    old = '''        except Exception as e:
            self.logger.debug(e)
            self.logger.info(f"Exception occurred during the verification of {type(self).__name__!r} "
                             f"for {cluster_ip}")
'''
    new = '''        except Exception as e:
            from framework.helpers.verification_errors import verification_error_detail
            detail = verification_error_detail(e, self.data, (self.pc_password,))
            self.logger.error(
                "RegisterToPc verification failed for %s: %s", cluster_ip, detail
            )
'''
    _replace_once(path, old, new, "RegisterToPc verification error")


def patch_pe_local_users() -> None:
    source = Path(__file__).resolve().parent
    core = source / 'pe_local_users.py'
    if not core.exists():
        core = source.parent / 'pe_local_users.py'
    _runtime_path('framework/helpers/pe_local_users.py').write_text(core.read_text(encoding='utf-8'), encoding='utf-8')
    _runtime_path('framework/scripts/python/pe/create/create_local_users_pe.py').write_text(
        (source / 'ztf_create_local_users_pe.py').read_text(encoding='utf-8'), encoding='utf-8',
    )
    registry = _runtime_path('framework/scripts/python/__init__.py')
    text = registry.read_text()
    if 'from .pe.create.create_local_users_pe import CreateLocalUsersPe' not in text:
        registry.write_text(text + '\nfrom .pe.create.create_local_users_pe import CreateLocalUsersPe\n__all__.append("CreateLocalUsersPe")\n')
    main_text = _runtime_path('main.py').read_text()
    if ('if input_scripts not in ([CreateLocalUsersPe], [SetPrismLoginTitlePe]):' in main_text
            and 'if CreateLocalUsersPe in scripts or SetPrismLoginTitlePe in scripts:' in main_text):
        return
    _replace_once(
        _runtime_path('main.py'),
        '            pre_run_actions += [create_pe_objects, create_pc_objects, create_ipam_object]\n',
        '            if input_scripts != [CreateLocalUsersPe]:\n'
        '                pre_run_actions += [create_pe_objects, create_pc_objects, create_ipam_object]\n',
        'PE local-user verified transport',
    )
    _replace_once(
        _runtime_path('main.py'),
        '    except Exception as e:\n        logger.error(e)\n    finally:\n',
        '    except Exception as e:\n'
        '        if CreateLocalUsersPe in scripts:\n'
        '            logger.error("CreateLocalUsersPe preparation failed; check saved configuration and vault access")\n'
        '            sys.exit(1)\n'
        '        logger.error(e)\n    finally:\n',
        'PE local-user preparation failure exit',
    )


def patch_pe_login_title() -> None:
    source = Path(__file__).resolve().parent
    core = source / 'pe_login_title.py'
    if not core.exists():
        core = source.parent / 'pe_login_title.py'
    _runtime_path('framework/helpers/pe_login_title.py').write_text(
        core.read_text(encoding='utf-8'), encoding='utf-8',
    )
    _runtime_path('framework/scripts/python/pe/other_ops/set_prism_login_title_pe.py').write_text(
        (source / 'ztf_set_prism_login_title_pe.py').read_text(encoding='utf-8'), encoding='utf-8',
    )
    registry = _runtime_path('framework/scripts/python/__init__.py')
    text = registry.read_text()
    marker = 'from .pe.other_ops.set_prism_login_title_pe import SetPrismLoginTitlePe'
    if marker not in text:
        registry.write_text(text + '\n' + marker + '\n__all__.append("SetPrismLoginTitlePe")\n')
    _replace_once(
        _runtime_path('main.py'),
        '            if input_scripts != [CreateLocalUsersPe]:\n',
        '            if input_scripts not in ([CreateLocalUsersPe], [SetPrismLoginTitlePe]):\n',
        'dedicated PE login-title transport',
    )
    _replace_once(
        _runtime_path('main.py'),
        '        if CreateLocalUsersPe in scripts:\n',
        '        if CreateLocalUsersPe in scripts or SetPrismLoginTitlePe in scripts:\n',
        'PE login-title safe preparation error',
    )
    _replace_once(
        _runtime_path('main.py'),
        '            logger.error("CreateLocalUsersPe preparation failed; check saved configuration and vault access")\n',
        '            logger.error("PE administration preparation failed; check saved configuration and vault access")\n',
        'PE administration safe error message',
    )
    _replace_once(
        _runtime_path('main.py'),
        '        wf_handler.run_functions(pre_run_actions)\n',
        '        if workflow_type == "config-cluster":\n'
        '            from framework.helpers.pe_login_title import has_title_intent\n'
        '            wf_handler.run_functions([get_input_data])\n'
        '            remaining_actions = [action for action in pre_run_actions if action is not get_input_data]\n'
        '            if has_title_intent(wf_handler.data):\n'
        '                remaining_actions = [action for action in remaining_actions\n'
        '                                     if action not in (create_pe_objects, create_pc_objects, create_ipam_object)]\n'
        '            wf_handler.run_functions(remaining_actions)\n'
        '        else:\n'
        '            wf_handler.run_functions(pre_run_actions)\n',
        'title-only workflow preparation before legacy object creation',
    )
    path = _runtime_path('framework/scripts/python/pe/configure_cluster.py')
    _replace_once(
        path,
        '    def execute(self):\n        create_pe_objects(self.data, global_data=self.global_data)\n',
        '    def execute(self):\n'
        '        from framework.helpers.pe_login_title import has_title_intent\n'
        '        if has_title_intent(self.data):\n'
        '            from framework.scripts.python.pe.other_ops.set_prism_login_title_pe import SetPrismLoginTitlePe\n'
        '            for key in ("vaults", "vault_to_use"):\n'
        '                if key not in self.data and key in self.global_data:\n'
        '                    self.data[key] = self.global_data[key]\n'
        '            self.results.update(SetPrismLoginTitlePe(self.data).run())\n'
        '            self.data["json_output"] = self.results\n'
        '            return\n'
        '        create_pe_objects(self.data, global_data=self.global_data)\n',
        'title-only cluster configuration before legacy preparation',
    )


def patch_pe_postconfig_verification() -> None:
    source = Path(__file__).with_name('ztf_pe_postconfig.py')
    _runtime_path('framework/helpers/pe_postconfig.py').write_text(source.read_text(encoding='utf-8'), encoding='utf-8')
    for relative, name, mixin in (
        ('other_ops/change_system_password.py', 'ChangeDefaultAdminPasswordPe', 'VerifiedPasswordChange'),
        ('create/create_container_pe.py', 'CreateContainerPe', 'VerifiedContainers'),
    ):
        path = _runtime_path('framework/scripts/python/pe/' + relative)
        text = path.read_text()
        marker = f'from framework.helpers.pe_postconfig import {mixin}\n'
        if marker in text:
            continue
        tree = ast.parse(text)
        cls = next(node for node in tree.body if isinstance(node, ast.ClassDef) and node.name == name)
        if [ast.unparse(base) for base in cls.bases] != ['ClusterScript']:
            raise SystemExit(f'Unexpected PE runtime base class in {path}')
        methods = [node for node in cls.body if isinstance(node, ast.FunctionDef)
                   and node.name in ('execute_single_cluster', 'verify_single_cluster')]
        if len(methods) != 2:
            raise SystemExit(f'Unexpected PE runtime methods in {path}')
        lines = text.splitlines(keepends=True)
        for method in reversed(methods):
            del lines[method.lineno - 1:method.end_lineno]
        text = ''.join(lines).replace(f'class {name}(ClusterScript):', f'class {name}({mixin}, ClusterScript):', 1)
        patched = marker + text
        ast.parse(patched)
        path.write_text(patched)


def patch_pe_tls_policy() -> None:
    source = Path(__file__).resolve().parent / 'pe_tls.py'
    if not source.exists():
        source = source.parent.parent / 'pe_tls.py'
    _runtime_path('pe_tls.py').write_text(source.read_text(encoding='utf-8'), encoding='utf-8')


def patch_existing_entity_checks() -> None:
    v3_source = Path(__file__).with_name('ztf_pc_v3_checks.py')
    _runtime_path('framework/helpers/pc_v3_checks.py').write_text(v3_source.read_text(encoding='utf-8'), encoding='utf-8')
    source = Path(__file__).with_name('ztf_existing_entities.py')
    _runtime_path('framework/helpers/existing_entities.py').write_text(source.read_text(encoding='utf-8'), encoding='utf-8')
    category_source = Path(__file__).with_name('ztf_pc_category_guard.py')
    _runtime_path('framework/helpers/pc_category_guard.py').write_text(category_source.read_text(encoding='utf-8'), encoding='utf-8')
    image_source = Path(__file__).with_name('ztf_pc_image_guard.py')
    _runtime_path('framework/helpers/pc_image_guard.py').write_text(image_source.read_text(encoding='utf-8'), encoding='utf-8')
    for relative, name, bases, mixin in (
        ('pe/create/create_vm_pe.py', 'CreateVmPe', 'ClusterScript', 'CheckedPeVms'),
        ('pe/create/create_pe_subnets.py', 'CreateSubnetPe', 'ClusterScript', 'CheckedPeSubnets'),
        ('pe/create/create_container_pe.py', 'CreateContainerPe', 'VerifiedContainers, ClusterScript', 'CheckedContainers'),
        ('pc/create/create_pc_vms.py', 'CreateVmsPc', 'PcScript', 'CheckedPcVms'),
        ('pc/create/create_pc_subnets.py', 'CreateSubnetsPc', 'Script', 'CheckedPcSubnets'),
        ('pc/create/create_pc_categories.py', 'CreateCategoryPc', 'PcScript', 'CheckedPcCategories'),
        ('pc/upload/pc_image_upload.py', 'PcImageUpload', 'Script', 'CheckedPcImages'),
    ):
        path = _runtime_path('framework/scripts/python/' + relative)
        text = path.read_text()
        helper = 'pc_image_guard' if mixin == 'CheckedPcImages' else 'pc_category_guard' if mixin == 'CheckedPcCategories' else 'existing_entities'
        marker = f'from framework.helpers.{helper} import {mixin}\n'
        if marker in text:
            continue
        tree = ast.parse(text)
        cls = next(node for node in tree.body if isinstance(node, ast.ClassDef) and node.name == name)
        if ', '.join(ast.unparse(base) for base in cls.bases) != bases:
            raise SystemExit(f'Unexpected existing-entity runtime base class in {path}')
        lines = text.splitlines(keepends=True)
        for node in cls.body:
            if isinstance(node, ast.FunctionDef) and node.name in ('execute', 'verify'):
                lines[node.lineno - 1] = lines[node.lineno - 1].replace(
                    f'def {node.name}(', f'def _existing_entities_original_{node.name}(', 1)
        patched = marker + ''.join(lines).replace(f'class {name}({bases}):', f'class {name}({mixin}, {bases}):', 1)
        ast.parse(patched)
        path.write_text(patched)
    _replace_once(
        _runtime_path('framework/scripts/python/pe/configure_cluster.py'),
        'main_cluster_batch_scripts = BatchScript(parallel=True)',
        'main_cluster_batch_scripts = BatchScript(parallel="existing_entity_policy" not in self.data)',
        'checked cluster configuration sequencing',
    )
    patch_checked_pc_workflows()


def patch_checked_pc_workflows() -> None:
    """Keep opt-in checks on v3 contracts; legacy branches remain byte-compatible."""
    for filename, name, bases in (
        ('create_address_groups_pc.py', 'CreateAddressGroups', 'PcScript'),
        ('create_service_groups_pc.py', 'CreateServiceGroups', 'PcScript'),
        ('create_security_policy_pc.py', 'CreateNetworkSecurityPolicy', 'PcScript'),
        ('create_protection_policy_pc.py', 'CreateProtectionPolicy', 'Script'),
        ('create_recovery_plan.py', 'CreateRecoveryPlan', 'Script'),
        ('create_vpc_pc.py', 'CreateVPC', 'PcScript'),
    ):
        path = _runtime_path('framework/scripts/python/pc/create/' + filename)
        text = path.read_text()
        marker = 'from framework.helpers.pc_v3_checks import CheckedPcEntities\n'
        if marker in text:
            if '    def _existing_entities_original_verify(' not in text:
                text = text.replace('    def verify(', '    def _existing_entities_original_verify(', 1)
                text += '\n    def verify(self, **kwargs):\n        return CheckedPcEntities.verify(self, **kwargs)\n'
                ast.parse(text); path.write_text(text)
            continue
        tree = ast.parse(text)
        cls = next(node for node in tree.body if isinstance(node, ast.ClassDef) and node.name == name)
        if ', '.join(ast.unparse(base) for base in cls.bases) != bases:
            raise SystemExit('Unexpected checked PC entity runtime base: ' + filename)
        lines = text.splitlines(keepends=True)
        for node in ast.walk(cls):
            if (isinstance(node, ast.If) and isinstance(node.test, ast.Compare)
                    and any(isinstance(op, ast.In) for op in node.test.ops)
                    and isinstance(node.test.left, ast.Subscript)
                    and any(isinstance(child, ast.Continue) for statement in node.body for child in ast.walk(statement))):
                index = node.lineno - 1
                lines[index] = lines[index].rstrip().removesuffix(':') + ' and "existing_entity_policy" not in self.data:\n'
        text = marker + ''.join(lines).replace(f'class {name}({bases}):', f'class {name}(CheckedPcEntities, {bases}):', 1)
        text = text.replace('    def verify(', '    def _existing_entities_original_verify(', 1)
        text += '\n    def verify(self, **kwargs):\n        return CheckedPcEntities.verify(self, **kwargs)\n'
        ast.parse(text); path.write_text(text)
    batch = _runtime_path('framework/scripts/python/helpers/pc_batch_op.py')
    text = batch.read_text()
    marker = '    def _existing_entities_original_batch_create('
    if marker not in text:
        text = text.replace('    def batch_create(', marker, 1)
        text += '\n' if not text.endswith('\n') else ''
        # Insert inside the class, immediately before the renamed original.
        wrapper = ('    def batch_create(self, request_payload_list):\n'
                   '        from framework.helpers.pc_v3_checks import batch_create\n'
                   '        return batch_create(self, request_payload_list)\n\n')
        text = text.replace(marker, wrapper + marker, 1)
        ast.parse(text); batch.write_text(text)
    pc_script = _runtime_path('framework/scripts/python/pc/pc_script.py')
    text = pc_script.read_text()
    marker = '        # Explicit checked v3 VPC adapter\n'
    if marker not in text:
        text = text.replace('    def import_helpers_with_version_handling(self, entity):\n',
            '    def import_helpers_with_version_handling(self, entity):\n' + marker +
            '        if entity == "VPC" and self.data.get("pc_api_version") == "v3":\n'
            '            from framework.helpers.pc_v3_checks import Vpc\n'
            '            return Vpc(self.pc_session)\n', 1)
        ast.parse(text); pc_script.write_text(text)
    _replace_once(pc_script,
        "if PcScript.compare_versions(self.data['pc_version'], ENTITY_VERSION_MAP[entity][0]):",
        "if self.data.get('pc_api_version') != 'v3' and PcScript.compare_versions(self.data['pc_version'], ENTITY_VERSION_MAP[entity][0]):",
        'explicit checked PC API version selection')
    config = _runtime_path('framework/scripts/python/pc/configure_pc.py')
    text = config.read_text()
    text = text.replace('BatchScript(parallel=True)', 'BatchScript(parallel="existing_entity_policy" not in self.data)')
    config.write_text(text)


def main() -> None:
    patch_pe_tls_policy()
    patch_pc_entity_list()
    patch_pc_vm_payload_name()
    patch_deploy_pc_cvm_credential_fallback()
    patch_cvm_pc_metadata_download_check()
    patch_windows_log_cleanup()
    patch_pc_config_preserves_sessions()
    patch_pc_v4_batch_retry()
    patch_pe_role_mapping_optional_directory()
    patch_register_to_pc_verification()
    patch_pe_local_users()
    patch_pe_login_title()
    patch_pe_postconfig_verification()
    patch_existing_entity_checks()


if __name__ == "__main__":
    main()
