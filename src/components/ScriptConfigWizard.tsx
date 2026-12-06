import { Link } from '../router'
import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, ClipboardList, FileCode, Wand2 } from 'lucide-react'
import clsx from 'clsx'
import { dump } from 'js-yaml'
import { SCRIPTS } from '../data'
import { SCRIPT_CONFIG_SCHEMAS } from '../scriptConfigSchemas'
import type { ScriptConfigField, ScriptConfigSchema } from '../types'

interface Props {
  scriptIds: string[]
  onGenerate: (yaml: string) => void
}

type WizardValues = Record<string, string | number | boolean>

function defaultsFor(schema: ScriptConfigSchema): WizardValues {
  return Object.fromEntries(schema.fields.map(field => [field.key, field.defaultValue ?? (field.type === 'boolean' ? false : '')]))
}

function fieldComplete(field: ScriptConfigField, values: WizardValues): boolean {
  if (!field.required) return true
  const value = values[field.key]
  if (field.type === 'boolean') return true
  return String(value ?? '').trim().length > 0
}

function FieldInput({
  field,
  value,
  onChange,
}: {
  field: ScriptConfigField
  value: string | number | boolean
  onChange: (value: string | number | boolean) => void
}) {
  if (field.type === 'boolean') {
    return (
      <label className="flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-xs text-gray-400">
        <input
          type="checkbox"
          checked={Boolean(value)}
          onChange={event => onChange(event.target.checked)}
          className="h-4 w-4 rounded border-border bg-surface"
        />
        {field.label}
      </label>
    )
  }

  if (field.type === 'select') {
    return (
      <select className="input text-xs" value={String(value ?? '')} onChange={event => onChange(event.target.value)}>
        {(field.options ?? []).map(option => <option key={option} value={option}>{option}</option>)}
      </select>
    )
  }

  if (field.type === 'list') {
    return (
      <textarea
        id={`script-field-${field.key}`}
        className={clsx('input text-xs resize-none', field.key === 'local_user_refs' ? 'h-44' : 'h-20')}
        value={String(value ?? '')}
        onChange={event => onChange(event.target.value)}
        placeholder={field.placeholder}
        spellCheck={false}
      />
    )
  }

  return (
    <input
      className="input text-xs"
      id={`script-field-${field.key}`}
      type={field.type === 'number' ? 'number' : field.type === 'password' ? 'password' : 'text'}
      autoComplete={field.type === 'password' ? 'new-password' : undefined}
      value={String(value ?? '')}
      onChange={event => onChange(field.type === 'number' ? Number(event.target.value) : event.target.value)}
      placeholder={field.placeholder}
    />
  )
}

export default function ScriptConfigWizard({ scriptIds, onGenerate }: Props) {
  const supportedScripts = useMemo(
    () => scriptIds.filter(id => SCRIPT_CONFIG_SCHEMAS[id]),
    [scriptIds],
  )
  const [selectedScriptId, setSelectedScriptId] = useState(supportedScripts[0] ?? '')
  const schema = selectedScriptId ? SCRIPT_CONFIG_SCHEMAS[selectedScriptId] : undefined
  const [values, setValues] = useState<WizardValues>(() => schema ? defaultsFor(schema) : {})
  const [showGuidance, setShowGuidance] = useState(false)
  const [generationError, setGenerationError] = useState('')
  const [checkExisting, setCheckExisting] = useState(false)
  const canCheckExisting = scriptIds.length > 0 && scriptIds.every(id =>
    ['CreateVmPe', 'CreateVmsPc', 'CreateSubnetPe', 'CreateSubnetsPc', 'CreateContainerPe', 'CreateCategoryPc', 'PcImageUpload', 'CreateAddressGroups', 'CreateServiceGroups', 'CreateNetworkSecurityPolicy', 'CreateProtectionPolicy', 'CreateRecoveryPlan', 'CreateVPC'].includes(id))
  const [categoryScope, setCategoryScope] = useState({ uuid: '', acknowledged: false, verifyTls: true, reason: '' })
  const categoryGuard = selectedScriptId === 'CreateCategoryPc'
  const imageGuard = selectedScriptId === 'PcImageUpload'
  const namedGuard = ['CreateAddressGroups','CreateServiceGroups','CreateNetworkSecurityPolicy','CreateProtectionPolicy','CreateRecoveryPlan','CreateVPC'].includes(selectedScriptId)
  const [pcApiVersion, setPcApiVersion] = useState('v3')

  useEffect(() => {
    if (!supportedScripts.length) {
      setSelectedScriptId('')
      return
    }
    if (!supportedScripts.includes(selectedScriptId)) {
      setSelectedScriptId(supportedScripts[0])
    }
  }, [selectedScriptId, supportedScripts])

  useEffect(() => {
    if (schema) setValues(defaultsFor(schema))
  }, [schema])

  if (!schema) {
    return (
      <div className="rounded-lg border border-border bg-surface-elevated/40 px-3 py-2">
        <p className="text-xs text-gray-500">No wizard is available yet for the selected script queue.</p>
      </div>
    )
  }

  const missingRequired = schema.fields.filter(field => !fieldComplete(field, values))
  const scriptName = SCRIPTS.find(script => script.id === selectedScriptId)?.name ?? selectedScriptId

  return (
    <div className="rounded-lg border border-border bg-surface-elevated/40 p-3">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <Wand2 size={15} className="text-nutanix-cyan" />
            <h4 className="text-sm font-semibold text-gray-200">Config Wizard</h4>
            <span className="badge badge-blue text-xs">{scriptName}</span>
            {schema.riskLevel === 'destructive' && <span className="badge badge-red text-xs">destructive</span>}
          </div>
          <p className="mt-1 text-xs text-gray-500">{schema.description}</p>
        </div>
        {supportedScripts.length > 1 && (
          <select
            className="input w-60 text-xs"
            value={selectedScriptId}
            onChange={event => setSelectedScriptId(event.target.value)}
          >
            {supportedScripts.map(id => (
              <option key={id} value={id}>{SCRIPTS.find(script => script.id === id)?.name ?? id}</option>
            ))}
          </select>
        )}
      </div>

      {schema.riskLevel === 'destructive' && (
        <div className="mt-3 rounded-lg border border-red-900/50 bg-red-950/20 px-3 py-2 text-xs text-red-200">
          <div className="flex items-start gap-2">
            <AlertTriangle size={14} className="mt-0.5 flex-shrink-0" />
            <p>Review targets carefully. This script can delete, disable, disconnect, power, or update infrastructure state.</p>
          </div>
        </div>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setValues({ ...defaultsFor(schema), ...(schema.exampleValues ?? {}) })}
          className="btn-secondary gap-1.5 text-xs"
        >
          <FileCode size={13} />
          Load Example
        </button>
        <button
          type="button"
          onClick={() => setShowGuidance(prev => !prev)}
          className="btn-secondary gap-1.5 text-xs"
        >
          <ClipboardList size={13} />
          Required Fields
        </button>
      </div>

      {showGuidance && (
        <div className="mt-3 rounded-lg border border-border bg-gray-900/50 px-3 py-2">
          <p className="text-xs font-medium text-gray-400">Required guidance</p>
          <ul className="mt-2 space-y-1 text-xs text-gray-500">
            {(schema.requiredNotes?.length ? schema.requiredNotes : ['No required fields are declared for this wizard.']).map(note => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {schema.fields.map(field => (
          <div key={field.key} className={clsx(field.key === 'local_user_refs' ? 'col-span-full' : field.type === 'list' && 'md:col-span-2 xl:col-span-1')}>
            {field.type !== 'boolean' && (
              <label className="label mb-1" htmlFor={`script-field-${field.key}`}>
                {field.label}
                {field.required && <span className="ml-1 text-red-400">*</span>}
              </label>
            )}
            <FieldInput
              field={field}
              value={values[field.key]}
              onChange={value => setValues(prev => ({ ...prev, [field.key]: value }))}
            />
            {field.help && <p className="mt-1 text-[11px] text-gray-600">{field.help}</p>}
          </div>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <p className={clsx('text-xs', missingRequired.length ? 'text-yellow-300' : 'text-gray-500')}>
          {missingRequired.length ? `${missingRequired.length} required field${missingRequired.length === 1 ? '' : 's'} missing` : 'Review generated YAML before running.'}
        </p>
        <button
          onClick={() => {
            setGenerationError('')
            try {
              let policy = canCheckExisting && checkExisting ? 'existing_entity_policy: verify-or-create\n' : ''
              if (policy && imageGuard && (!/^[a-fA-F0-9]{64}$/.test(String(values.sha256 ?? '')) || !Number.isSafeInteger(Number(values.size_bytes)) || Number(values.size_bytes) <= 0)) {
                setGenerationError('Provide the image SHA256 and exact positive size in bytes before generating checked upload YAML.'); return
              }
              if (policy && (categoryGuard || imageGuard || namedGuard)) {
                if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(categoryScope.uuid) || /^0{8}-0{4}-0{4}-0{4}-0{12}$/.test(categoryScope.uuid) || !categoryScope.acknowledged) { setGenerationError('Provide the exact PC UUID and acknowledge the PC-wide creation scope.'); return }
                if (!categoryScope.verifyTls && categoryScope.reason.trim().length < 10) { setGenerationError('Provide a per-run TLS exception reason of at least 10 characters.'); return }
                policy += dump({ pc_api_version: namedGuard ? 'v3' : pcApiVersion, expected_pc_uuid: categoryScope.uuid, acknowledge_pc_wide: true, verify_tls: categoryScope.verifyTls, ...(!categoryScope.verifyTls ? { tls_bypass_reason: categoryScope.reason } : {}) })
              }
              onGenerate(policy + schema.build(values))
            }
            catch { setGenerationError('Check field formatting before generating YAML.') }
          }}
          disabled={missingRequired.length > 0}
          className="btn-primary gap-1.5 text-xs"
        >
          <FileCode size={13} />
          Generate YAML
        </button>
      </div>
      {canCheckExisting && <div className="mt-3 text-xs text-gray-500">
        <label className="flex items-center gap-2"><input type="checkbox" checked={checkExisting} onChange={event => setCheckExisting(event.target.checked)} />Check existing objects before creation</label>
        {(categoryGuard || imageGuard || namedGuard) && checkExisting && <div className="mt-3 space-y-3">
          <label className="block">PC API contract<select className="input mt-1" value={namedGuard ? 'v3' : pcApiVersion} onChange={event => setPcApiVersion(event.target.value)} disabled={namedGuard}><option value="v3">v3: PC 2024.2.0.5+ (validated response evidence required)</option>{!namedGuard && <option value="v4">v4.0: existing category/image contract</option>}</select></label>
          {namedGuard && <p>Read and compare the requested properties before creation. Different or unreadable settings stop execution. Policy rules, recovery ordering and ownership are never implicitly overwritten.</p>}
          {!namedGuard && <p>{imageGuard ? 'Images are PC-wide. Supply the exact SHA256 and size in bytes. Skip only a verified content, type, description and placement match; create missing images once and verify their tasks and readback. No replacement or overwrite. Select the API contract; v3 requires target-readable SHA256 evidence.' : 'Categories are PC-wide. Check exact USER key/value pairs, skip verified matches and create only missing pairs. Existing descriptions and associations are never changed. System/internal keys and incomplete evidence stop the run. Select the explicit v3 or synchronous v4.0 API contract.'}</p>}
          <label className="block">Expected PC UUID<input className="input mt-1" value={categoryScope.uuid} onChange={event => setCategoryScope(prev => ({ ...prev, uuid: event.target.value }))} /></label>
          <label className="flex gap-2"><input type="checkbox" checked={categoryScope.acknowledged} onChange={event => setCategoryScope(prev => ({ ...prev, acknowledged: event.target.checked }))} />I understand checked {namedGuard ? 'entity' : imageGuard ? 'image' : 'category'} creation is PC-wide</label>
          <label className="flex gap-2"><input type="checkbox" checked={categoryScope.verifyTls} onChange={event => setCategoryScope(prev => ({ ...prev, verifyTls: event.target.checked }))} />Verify PC TLS certificate for {namedGuard ? 'entity' : imageGuard ? 'image' : 'category'} checks</label>
          {!categoryScope.verifyTls && <label className="block">Per-run {namedGuard ? 'entity' : imageGuard ? 'image' : 'category'} TLS exception reason<input className="input mt-1" maxLength={500} value={categoryScope.reason} onChange={event => setCategoryScope(prev => ({ ...prev, reason: event.target.value }))} /><span>HTTPS stays encrypted; server identity is not authenticated. This setting is included in the YAML and its normal approval review.</span></label>}
        </div>}
        <p className="mt-1">Requires the updated ZTF 1.x runtime. Skip only verified matches; stop on differences, ambiguous identity or unreadable properties. No overwrite. This check covers the selected creation scripts, not other workflow steps.</p><Link className="text-accent text-sm" to="/configure/existing-objects">Review differences and supported updates separately</Link>
      </div>}
      {generationError && <p role="alert" className="mt-2 text-xs text-red-400">{generationError}</p>}
    </div>
  )
}
