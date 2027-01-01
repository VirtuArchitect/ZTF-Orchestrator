export type WorkflowCategory = 'Infrastructure' | 'Prism Central' | 'Configuration' | 'Pod Operations' | 'Workloads' | 'Services' | 'System'

export interface WorkflowDef {
  id: string
  name: string
  description: string
  category: WorkflowCategory
  icon: string
  configFile: string
  details: string
  runtimeMode?: 'ztf1' | 'ztf2'
  ztf2Template?: Ztf2TemplateId | string
}

export type Ztf2TemplateId =
  | 'prism-category'
  | 'subnet-intent'
  | 'project'
  | 'image-registration'
  | 'vm-deployment'
  | 'security-groups'
  | 'protection-policy'
  | 'recovery-plan'

export interface ScriptDef {
  id: string
  name: string
  category: string
  description: string
}

export interface Ztf2ScriptDef {
  id: string
  name: string
  category: string
  description: string
  details: string
  icon: string
  legacyScriptIds: string[]
  ztf2Template: Ztf2TemplateId
}

export type ScriptConfigFieldType = 'text' | 'password' | 'number' | 'select' | 'list' | 'boolean'

export interface ScriptConfigField {
  key: string
  label: string
  type: ScriptConfigFieldType
  required?: boolean
  placeholder?: string
  defaultValue?: string | number | boolean
  options?: string[]
  help?: string
}

export interface ScriptConfigSchema {
  scriptId: string
  title: string
  description: string
  fields: ScriptConfigField[]
  build: (values: Record<string, string | number | boolean>) => string
  exampleValues?: Record<string, string | number | boolean>
  requiredNotes?: string[]
  riskLevel?: 'low' | 'medium' | 'high' | 'destructive'
  confirmationPhrase?: string
}

export interface Credential {
  ref: string
  username: string
  password: string
}

export type GlobalVaultProvider =
  | 'local'
  | 'environment'
  | 'hashicorp_vault'
  | 'cyberark'
  | 'azure_key_vault'
  | 'aws_secrets_manager'
  | 'delinea'
  | 'beyondtrust'
  | 'custom_api'

export type GlobalIpamProvider =
  | 'static'
  | 'csv'
  | 'netbox'
  | 'nautobot'
  | 'phpipam'
  | 'infoblox'
  | 'bluecat'
  | 'efficientip'
  | 'microsoft_ipam'
  | 'custom_api'

export interface GlobalConfig {
  vault_to_use: GlobalVaultProvider
  ip_allocation_method: GlobalIpamProvider
  vaults: {
    local?: {
      credentials: Record<string, { username: string; password: string }>
    }
    cyberark?: {
      host: string
      cert_file: string
      key_file: string
      credentials: Record<string, { username: string; password: string }>
    }
    [provider: string]: unknown
  }
  ipam?: {
    method: GlobalIpamProvider
    endpoint?: string
    credential_ref?: string
    dns_view?: string
    network_view?: string
  }
  infoblox?: {
    host: string
    username: string
    password: string
    dns_view: string
    network_view: string
  }
}

export interface Execution {
  id: string
  workflow: string
  type: 'workflow' | 'script'
  command: string
  status: 'running' | 'success' | 'failed' | 'cancelled' | 'interrupted'
  returnCode?: number | null
  duration?: number
  timestamp: string
  configFile?: string
  configContent?: string
  configPath?: string
  stdout?: string
  stderr?: string
  diagnostics?: {
    category: string
    likelyFix: string
    evidence?: string
  }
}

export type ExecutionJobStatus = 'queued' | 'running' | 'cancelling' | 'success' | 'failed' | 'cancelled' | 'interrupted'

export interface ExecutionJobLogEvent {
  type: 'start' | 'stdout' | 'stderr' | 'error' | 'done' | 'job' | string
  data: unknown
  ts: string
}

export interface FoundationMetric {
  status: 'unknown' | 'pending' | 'running' | 'completed' | 'failed' | 'cancelled'
  percent: number | null
}

export interface FoundationNodeProgress extends FoundationMetric {
  serial: string
  hostIp: string
  cvmIp: string
  activity: string
}

export interface FoundationDeploymentStatus extends FoundationMetric {
  connection: 'waiting' | 'connected' | 'lost'
  startedAt?: string
  updatedAt?: string
  lastSuccessfulAt?: string | null
  foundationUrl?: string
  phases: Array<FoundationMetric & { id: string; label: string; nodes: FoundationNodeProgress[] }>
  nodes: FoundationNodeProgress[]
}

export interface ExecutionProgress {
  phase: string
  percent: number
  detail?: string
  estimated: boolean
  updatedAt?: string
}

export interface ExecutionJob {
  id: string
  status: ExecutionJobStatus
  workflow: string
  type: 'workflow' | 'script' | 'nkp' | 'ztf2'
  framework?: 'ztf' | 'nkp' | string
  user: string
  createdAt: string
  updatedAt: string
  startedAt?: string
  finishedAt?: string
  returnCode?: number | null
  progress?: ExecutionProgress
  lastRecordedStage?: string
  foundationStatus?: FoundationDeploymentStatus
  logs?: ExecutionJobLogEvent[]
  taskIds?: string[]
  trace?: {
    framework?: string
    phase?: string
    runtimeMode?: string
    action?: string
    planId?: string
    planPath?: string
    inputFile?: string
    globalFile?: string
    stateFile?: string
    inputSha256?: string
    globalSha256?: string
    statePath?: string
    ztfVersionRef?: string
    workflowTemplate?: string
    configFile?: string
    configSource?: string
    generatedConfigFile?: string
    approvalId?: string
    profileId?: string
    profileName?: string
    profileRevision?: number
    templateId?: string
    templateName?: string
    schemaStatus?: string
    schemaMissing?: string[]
    schemaWarnings?: string[]
  }
  diagnostics?: {
    command?: string
    commandArgs?: string[]
    workingDir?: string
    configFile?: string
    configPath?: string
    stdoutTail?: string
    stderrTail?: string
    category?: string
    likelyFix?: string
    evidence?: string
  }
}

export interface SystemCheck {
  name: string
  ok: boolean
  value: string | null
}

export interface PipelineStep {
  workflow:   string
  configFile: string
}

export interface Pipeline {
  /** Organisational label only; execution targets remain in step YAML. */
  groupId?: string
  executor?: 'legacy' | 'native'
  id:        string
  name:      string
  steps:     PipelineStep[]
  createdAt: string
  updatedAt: string
}

export interface PipelineStepResult {
  step:       number
  workflow:   string
  configFile?: string
  status:     'success' | 'failed' | 'skipped' | 'running'
  returnCode?: number
}

export interface Settings {
  ztfPath: string
  ztf1Enabled?: boolean
  ztf2Enabled?: boolean
  ztf2Path?: string
  ztf2Command?: string
  ztf2ProjectDir?: string
  nkpPath: string
  pythonPath: string
  configDir: string
  repoUrl: string
  nkpRepoUrl: string
  webhookUrl: string
  activeProfileId: string
  connectionProfiles: ConnectionProfile[]
  approvalRequiredWorkflows?: string[]
}

export interface ConnectionProfile {
  id: string
  name: string
  description?: string
  environment: 'lab' | 'preprod' | 'production' | 'customer' | 'other'
  prismCentral: {
    endpoint: string
    credentialRef: string
    remoteCredentialRef: string
    defaultPcVersion: string
    enableObjects: boolean
    enableNke: boolean
    enableFlow: boolean
    enableNetworkController: boolean
  }
  foundationCentral: {
    endpoint: string
    credentialRef: string
    apiKeyRef: string
    aosUrl: string
    hypervisorType: 'kvm' | 'esx' | 'hyperv'
    hypervisorUrl: string
    foundationVersion: string
  }
  prismElement: {
    defaultClusterVip: string
    peCredentialRef: string
    cvmCredentialRef: string
    storageContainer: string
    networkName: string
  }
  ncm: {
    endpoint: string
    credentialRef: string
    projectName: string
    accountName: string
  }
  directory: {
    domain: string
    ldapUrl: string
    serviceAccountCredentialRef: string
    defaultGroups: string
  }
  ipam: {
    method: 'static' | 'infoblox'
    infobloxHost: string
    credentialRef: string
    dnsView: string
    networkView: string
  }
  defaults: {
    dnsServers: string
    ntpServers: string
    timezone: string
    siteCode: string
  }
}

export type DriftStatus = 'matched' | 'drifted' | 'unknown'
export type DriftFindingStatus = 'matched' | 'changed' | 'missing' | 'unexpected' | 'unknown'
export type DriftBaseline = 'last_applied' | 'current_state' | 'live_pe'

export interface DriftFinding {
  path: string
  status: DriftFindingStatus
  desired: unknown
  observed: unknown
}

export interface DriftRun {
  id: string
  configFile: string
  workflow?: string
  status: DriftStatus
  baseline: DriftBaseline
  collectedAt?: string
  collections?: Array<{ endpoint: string; errors: Record<string, string> }>
  observedLabel: string
  appliedExecutionId?: string | null
  summary: {
    matched: number
    changed: number
    missing: number
    unexpected: number
    total: number
    unknown?: number
  }
  findings: DriftFinding[]
  timestamp: string
  user: string
  trigger?: 'manual' | 'manual_policy' | 'scheduled'
  policyId?: string | null
  message?: string
}

export type DriftPolicyNotifyOn = 'drift_or_unknown' | 'drift_only' | 'every_run' | 'never'

export interface DriftPolicy {
  id: string
  name: string
  workflow: string
  script: string
  configFile: string
  configContent: string
  baseline: DriftBaseline
  currentStateContent?: string
  notifyOn: DriftPolicyNotifyOn
  cronExpr: string
  enabled: boolean
  createdAt: string
  nextRun: string | null
  lastRun: string | null
  lastStatus: DriftStatus | 'error' | null
  type?: 'drift_check'
}

export type UpgradeAdvisorStatus = 'blocked' | 'warning' | 'review' | 'unknown' | 'clear'
export type UpgradeAdvisorSeverity = 'critical' | 'high' | 'medium' | 'low' | 'info'

export interface UpgradeAdvisorFinding {
  id: string
  title: string
  status: UpgradeAdvisorStatus
  severity: UpgradeAdvisorSeverity
  component: string
  sourceVersion?: string
  targetVersion?: string
  message: string
  guidance: string
  evidence: Array<{ key: string; expected: unknown; observed: unknown }>
  source?: { label?: string; url?: string }
}

export interface UpgradeAdvisorPhase {
  id: string
  name: string
  status: 'implemented' | 'planned' | string
  outcome: string
}

export interface UpgradeAdvisorAssessment {
  id: string
  status: UpgradeAdvisorStatus
  summary: Record<UpgradeAdvisorStatus | 'total', number>
  inventory: {
    clusterName?: string
    components: Record<string, string>
  }
  targets: Record<string, string>
  context: {
    darkSite?: boolean
    edition?: string
    features?: string[]
  }
  findings: UpgradeAdvisorFinding[]
  rulesVersion: string
  sourcePacks?: Array<{ id: string; name: string; version: string; ruleCount: number }>
  generatedAt: string
  phases: UpgradeAdvisorPhase[]
  readOnly: boolean
}

export interface UpgradeAdvisorRules {
  version: string
  name: string
  description: string
  phases: UpgradeAdvisorPhase[]
  rules: unknown[]
  sourcePacks?: Array<{ id: string; name: string; version: string; ruleCount: number }>
  readOnly: boolean
}

export interface UpgradeAdvisorSourcePack {
  id: string
  name: string
  version: string
  description: string
  sourceType: string
  enabled: boolean
  rules: unknown[]
  createdAt: string
  updatedAt: string
  createdBy: string
  updatedBy: string
}

// Workflow config types

export interface NodeDetail {
  node_serial?: string
  cvm_ip: string
  host_ip: string
  ipmi_ip?: string
  cvm_vlan_id?: number
  hypervisor_hostname?: string
  cvm_ram?: number
}

export interface ClusterSpec {
  cluster_name: string
  cluster_vip: string
  redundancy_factor: 2 | 3
  cluster_size?: number
  cvm_ram?: number
  timezone?: string
  node_details?: NodeDetail[]
}

export interface NetworkSettings {
  name_servers_list: string[]
  ntp_servers_list: string[]
  cvm_gateway?: string
  cvm_netmask?: string
  ipmi_gateway?: string
  ipmi_netmask?: string
}

export interface ImagingParameters {
  aos_url: string
  aos_checksum?: string
  hypervisor_type: 'kvm' | 'esx' | 'hyperv'
  hypervisor_url: string
  hypervisor_checksum?: string
}

export interface SiteSpec {
  site_name: string
  use_existing_network_settings: boolean
  re_image: boolean
  imaging_parameters?: ImagingParameters
  network?: {
    host_subnet: string
    host_gateway: string
    ipmi_subnet?: string
    ipmi_gateway?: string
    domain?: string
  }
  clusters: ClusterSpec[]
  name_servers_list?: string[]
  ntp_servers_list?: string[]
}

export interface VlanConfig {
  name: string
  vlan_id: number
  network_ip?: string
  network_prefix?: number
  default_gw_ip?: string
  dhcp_domain_name?: string
  dhcp_domain_search?: string
  ip_pools?: Array<{ range: string }>
}

export interface StorageContainer {
  name: string
  replication_factor?: number
  compression?: boolean
  dedup?: boolean
  erasure_coding?: boolean
}

export interface ADConfig {
  ad_server_ip: string
  ad_name: string
  ad_domain: string
  service_account_username?: string
  service_account_password?: string
  role_mappings?: Array<{
    role: string
    entity_type: string
    entity_values: string[]
  }>
}

// ── Scheduled executions ──────────────────────────────────────────────────────

export interface Schedule {
  id:            string
  name:          string
  workflow:      string
  script:        string
  configFile:    string
  configContent: string
  cronExpr:      string
  enabled:       boolean
  createdAt:     string
  nextRun:       string | null
  lastRun:       string | null
  lastStatus:    'success' | 'failed' | 'error' | null
}

// ── Parallel execution ─────────────────────────────────────────────────────────

export interface ParallelSiteResult {
  label:       string
  status:      'pending' | 'running' | 'success' | 'failed' | 'error'
  returnCode:  number | null
  output:      string
  startedAt:   string | null
  finishedAt:  string | null
}

export interface ParallelRun {
  id:          string
  workflow:    string
  user:        string
  status:      'running' | 'success' | 'partial' | 'failed' | 'unknown'
  sites:       ParallelSiteResult[]
  startedAt:   string
  finishedAt:  string | null
}

export interface ParallelSiteInput {
  label:         string
  configContent: string
  configFile?:   string
}

// ── Approval gates ─────────────────────────────────────────────────────────────

export type ApprovalStatus = 'pending' | 'approved' | 'rejected' | 'expired'

export interface ApprovalRequest {
  id:            string
  workflow:      string
  configFile:    string
  configContent: string
  requestedBy:   string
  requestedAt:   string
  expiresAt:     string
  status:        ApprovalStatus
  decidedBy:     string | null
  decidedAt:     string | null
  notes:         string
  pipelineId:    string | null
  metadata?:      Record<string, unknown>
  jobId?:         string | null
  changeReview?: ApprovalChangeReview
  reviewAcknowledgedBy?: string
  reviewAcknowledgedAt?: string
}

export interface ApprovalChangeReview {
  version: number
  workflow: string
  configFile: string
  proposedSha256: string
  digest: string
  baseline: { status: 'operator_supplied' | 'unavailable' | 'server_collected' | 'simulated'; source: string; capturedAt: string; content: string | null;
    startedAt?: string; expiresAt?: string; target?: string; clusterUuid?: string; clusterName?: string; settings?: string[]; captureId?: string }
  proposed: string
  diff: string | null
  comparison: 'changed' | 'no_visible_difference' | 'unavailable'
  limitations: string
  rollback: { category: string; automatic: false; steps: string[]; sitePlan: string }
}

export interface ApprovalBaselineCapture {
  id: string
  simulated?: boolean
  target: string
  clusterUuid: string
  clusterName: string
  settings: string[]
  startedAt: string
  capturedAt: string
  expiresAt: string
}

export interface ClusterConfigSpec {
  cluster_ip: string
  name_servers_list?: string[]
  ntp_servers_list?: string[]
  eula?: {
    username: string
    company_name: string
    job_title: string
  }
  enable_pulse?: boolean
  active_directory?: ADConfig
  storage_containers?: StorageContainer[]
  networks?: VlanConfig[]
  ha_reservation?: boolean
  rebuild_reservation?: boolean
}
