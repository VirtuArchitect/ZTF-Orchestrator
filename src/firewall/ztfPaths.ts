import { splitAddresses, validateAddress, type PlanInput, type Role, type Feature } from './engine'

export const ZTF_PATHS = {
  'ztf-pe-api': { title: 'ZTF to Prism Element API', feature: 'ztfApi', destinations: ['peVip', 'cvms'], help: 'Which PE address does this workflow actually call? Copy the configured target and port. Include node addresses only if the workflow calls them as well as the shared cluster address.' },
  'ztf-pc-api': { title: 'ZTF to Prism Central API', feature: 'ztfApi', destinations: ['pcVip', 'pcNodes'], help: 'Use the PC endpoint in the installed workflow configuration. The PC web address and individual PC nodes are different targets; do not include all of them by default.' },
  'ztf-foundation-api': { title: 'ZTF to Foundation API', feature: 'ztfFoundation', destinations: ['pcVip', 'pcNodes', 'foundation'], help: 'Foundation Central on PC uses the configured PC endpoint. A Foundation VM or standalone appliance has its own endpoint. Supply the actual configured destination port; selecting a product does not prove its listener port.' },
  'ztf-cvm-ssh': { title: 'ZTF to CVM SSH', feature: 'ztfSsh', destinations: ['cvms', 'bootstrap'], help: 'Select only CVMs or temporary nodes that this SSH workflow calls. Record the configured SSH port and whether access ends after deployment. Do not enter an SSH password or key.' },
  'ztf-bmc-redfish': { title: 'ZTF to BMC Redfish', feature: 'ztfBmc', destinations: ['bmc'], help: 'Enter the hardware management addresses called by the Redfish workflow and its configured HTTPS port. This is separate from a host talking to its own management controller.' },
  'ztf-ui': { title: 'Jump server to ZTF web interface', feature: 'ztfUi', destinations: ['ztfUi'], help: 'Enter the published web listener and the approved computers that open it. Use the reverse proxy port visible to those computers, rather than a container or loopback port.' },
} as const
export type ZtfPathId = keyof typeof ZTF_PATHS
export interface ZtfPath { use: 'review' | 'yes' | 'no'; sourceRole: Role; destinationRole: Role; sources: string; destinations: string; port: string; phase: 'review' | 'Deployment' | 'Operation' | 'Support'; evidence: string }
export type ZtfPaths = Record<ZtfPathId, ZtfPath>
export function emptyZtfPaths(): ZtfPaths {
  return Object.fromEntries(Object.entries(ZTF_PATHS).map(([id, def]) => [id, { use: 'review', sourceRole: id === 'ztf-ui' ? 'jump' : 'ztf', destinationRole: def.destinations[0], sources: '', destinations: '', port: '', phase: 'review', evidence: '' }])) as ZtfPaths
}
export function ztfPathState(p: PlanInput, id: ZtfPathId) {
  const def = ZTF_PATHS[id], answer = p.ztfPaths?.[id] || emptyZtfPaths()[id], feature = p.features[def.feature as Feature]
  const missing: string[] = []
  if (feature === 'no') return { answer, missing, excluded: true, reason: 'Parent ZTF workflow is not used.' }
  if (feature !== 'yes') missing.push('Select whether the parent ZTF workflow is used.')
  if (answer.use === 'no') return { answer, missing, excluded: feature === 'yes', reason: 'This specific ZTF path is explicitly not used.' }
  if (answer.use !== 'yes') missing.push('Answer whether this specific path is used.')
  if (answer.use === 'yes') {
    if (!['ztf', 'jump', 'extra'].includes(answer.sourceRole)) missing.push('Choose an execution or approved administration source group.')
    if (!(def.destinations as readonly string[]).includes(answer.destinationRole)) missing.push('Choose a destination appropriate to this path.')
    if (id === 'ztf-foundation-api' && (p.foundation === 'none' || (p.foundation === 'Foundation Central' ? !['pcNodes', 'pcVip'].includes(answer.destinationRole) : answer.destinationRole !== 'foundation'))) missing.push('Foundation target group must match the selected deployment method.')
    for (const [field, role] of [['sources', answer.sourceRole], ['destinations', answer.destinationRole]] as const) {
      const addresses = splitAddresses(answer[field]), inventory = p.endpoints[role]
      if (!addresses.length) missing.push(`Enter the exact configured ${field}.`)
      if (!inventory?.zone.trim()) missing.push(`Enter the ${field} inventory zone.`)
      if (addresses.some(a => validateAddress(a, field === 'sources') || a.includes('/') || !splitAddresses(inventory?.addresses || '').includes(a))) missing.push(`Each ${field} address must be an individual address or hostname listed in the selected inventory group.`)
    }
    if (!/^\d{1,5}$/.test(answer.port) || Number(answer.port) < 1 || Number(answer.port) > 65535) missing.push('Enter the actual configured TCP destination port (1–65535).')
    if (answer.phase === 'review') missing.push('Choose deployment, ongoing operation or support access.')
    if (answer.evidence.trim().length < 12) missing.push('Reference the installed workflow/listener configuration, including how the endpoint hostname maps to the firewall addresses. No secrets.')
    if (id === 'ztf-ui' && answer.port !== p.ztfUiPort) missing.push('The configured path port and published ZTF web port must agree.')
  }
  return { answer, missing, excluded: false, reason: '' }
}
