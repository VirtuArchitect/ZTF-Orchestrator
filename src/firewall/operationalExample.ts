import example from './foundationCentralExample.json'
import { catalogue } from './engine'
import { readProject } from './project'

// Reserved documentation addresses and explicitly simulated configuration.
// In particular, the network team's unanswered reply handling is never filled.
export function foundationCentralExample() {
  return readProject(JSON.stringify({ schemaVersion: 1, evaluationVersion: 8, catalogueSource: catalogue.source, securityGuide: catalogue.securityGuide, input: example, decisions: {} })).input
}
