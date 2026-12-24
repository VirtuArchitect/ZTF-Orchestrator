import AccessControl from './pages/AccessControl'
import FleetOperations from './pages/FleetOperations'
import ReviewedObjects from './pages/ReviewedObjects'
import ScopedWorkspace from './pages/ScopedWorkspace'
import DareWizard from './pages/DareWizard'
import PostDeployment from './pages/PostDeployment'
import PostDeploymentRuns from './pages/PostDeploymentRuns'
import AhvUplinkMigration from './pages/AhvUplinkMigration'
import CreateVirtualSwitch from './pages/CreateVirtualSwitch'
import VirtualSwitchMtu from './pages/VirtualSwitchMtu'
import ClusterStorageStandard from './pages/ClusterStorageStandard'
import { BrowserRouter, Routes, Route, Navigate, useLocation } from './router'
import { useStore } from './store'
import Dashboard     from './pages/Dashboard'
import Clusters from './pages/Clusters'
import ClusterCentre from './pages/ClusterCentre'
import DeploymentHandover from './pages/DeploymentHandover'
import StartHere, { LandingPage, OperatorJourney } from './pages/StartHere'
import DeploymentDemo from './pages/DeploymentDemo'
import Setup         from './pages/Setup'
import GlobalConfig  from './pages/GlobalConfig'
import Workflows     from './pages/Workflows'
import WorkflowDetail from './pages/WorkflowDetail'
import UnregisterPeFromPc from './pages/UnregisterPeFromPc'
import Scripts       from './pages/Scripts'
import Executions    from './pages/Executions'
import Jobs          from './pages/Jobs'
import Settings      from './pages/Settings'
import ConfigFiles   from './pages/ConfigFiles'
import UserRoles     from './pages/UserRoles'
import Pipelines     from './pages/Pipelines'
import DisasterRecovery from './pages/DisasterRecovery'
import AuditLog      from './pages/AuditLog'
import DriftDetection    from './pages/DriftDetection'
import Schedules         from './pages/Schedules'
import ParallelExecution from './pages/ParallelExecution'
import Approvals         from './pages/Approvals'
import ValidationEvidence from './pages/ValidationEvidence'
import Appliance          from './pages/Appliance'
import UpgradeAdvisor     from './pages/UpgradeAdvisor'
import YamlStudio         from './pages/YamlStudio'
import Login             from './pages/Login'
import Layout            from './components/Layout'
import SessionActivity from './components/SessionActivity'
import { lazy, Suspense } from 'react'
const FirewallPlanner = lazy(() => import('./pages/ConnectivityPage'))

type Role = 'admin' | 'operator' | 'viewer'

function RequireAuth({ children }: { children: React.ReactNode }) {
  const sessionToken = useStore(s => s.sessionToken)
  if (!sessionToken) return <Navigate to="/login" replace />
  return <>{children}</>
}

function AccessDenied() {
  return (
    <Layout title="Access Denied" subtitle="Your current role does not allow access to this area">
      <div className="card max-w-xl">
        <h2 className="text-lg font-semibold text-gray-100 mb-2">Permission Required</h2>
        <p className="text-sm text-gray-400">
          This page is restricted by role. Contact an administrator if you need additional access.
        </p>
      </div>
    </Layout>
  )
}

function RequireRole({ roles, children }: { roles: Role[]; children: React.ReactNode }) {
  const sessionToken = useStore(s => s.sessionToken)
  const user = useStore(s => s.user)
  if (!sessionToken) return <Navigate to="/login" replace />
  if (!user || !roles.includes(user.role)) return <AccessDenied />
  return <>{children}</>
}

function RoleBoundary({children}: {children: React.ReactNode}) {
  const user = useStore(s => s.user)
  const token = useStore(s => s.sessionToken)
  const location = useLocation()
  if (token && user && user.role !== 'admin' && location.pathname !== '/login') {
    if (location.pathname !== '/operations') return <Navigate to="/operations" replace />
    return <ScopedWorkspace />
  }
  return <>{children}</>
}

export default function App() {
  return (
    <BrowserRouter>
      <SessionActivity />
      <RoleBoundary><Routes>
        <Route path="/firewall-planner" element={<RequireRole roles={['admin']}><Suspense fallback={<Layout title="Connectivity"><p>Loading source catalogue…</p></Layout>}><FirewallPlanner /></Suspense></RequireRole>} />
        <Route path="/workflows/review-existing-objects" element={<RequireRole roles={['admin']}><ReviewedObjects /></RequireRole>} />
        <Route path="/configure/existing-objects" element={<RequireRole roles={['admin']}><ReviewedObjects /></RequireRole>} />
        <Route path="/operations" element={<RequireAuth><ScopedWorkspace /></RequireAuth>} />
        <Route path="/access-control" element={<RequireRole roles={['admin']}><AccessControl /></RequireRole>} />
        {/* Public */}
        <Route path="/login" element={<Login />} />

        {/* Protected */}
        {import.meta.env.VITE_ZTF_DEMO === 'true' && <Route path="/deployment-demo" element={<RequireAuth><DeploymentDemo /></RequireAuth>} />}
        <Route path="/" element={
          <RequireAuth><LandingPage /></RequireAuth>
        } />
        <Route path="/start" element={
          <RequireAuth><StartHere /></RequireAuth>
        } />
        <Route path="/start/:journey" element={
          <RequireAuth><OperatorJourney /></RequireAuth>
        } />
        <Route path="/overview" element={
          <RequireAuth><Dashboard /></RequireAuth>
        } />
        <Route path="/clusters" element={<RequireAuth><Clusters /></RequireAuth>} />
        <Route path="/fleet" element={<RequireRole roles={['admin']}><FleetOperations /></RequireRole>} />
        <Route path="/clusters/:id" element={<RequireRole roles={['admin']}><ClusterCentre /></RequireRole>} />
        <Route path="/clusters/:id/handover" element={<RequireRole roles={['admin']}><DeploymentHandover /></RequireRole>} />
        <Route path="/recovery" element={<RequireAuth><DisasterRecovery /></RequireAuth>} />
        <Route path="/recovery/runs" element={<RequireAuth><DisasterRecovery /></RequireAuth>} />
        <Route path="/recovery/rehearsals" element={<RequireAuth><DisasterRecovery /></RequireAuth>} />
        <Route path="/setup" element={
          <RequireRole roles={['admin', 'operator']}><Setup /></RequireRole>
        } />
        <Route path="/global-config" element={
          <RequireRole roles={['admin', 'operator', 'viewer']}><GlobalConfig /></RequireRole>
        } />
        <Route path="/workflows" element={
          <RequireRole roles={['admin', 'operator']}><Workflows runtimeMode="ztf1" /></RequireRole>
        } />
        <Route path="/configure/dare" element={<RequireRole roles={['admin']}><DareWizard /></RequireRole>} />
        <Route path="/configure/create-virtual-switch" element={<RequireRole roles={['admin']}><CreateVirtualSwitch /></RequireRole>} />
        <Route path="/scripts/create-virtual-switch" element={<RequireRole roles={['admin']}><CreateVirtualSwitch /></RequireRole>} />
        <Route path="/scripts/change-virtual-switch-mtu" element={<RequireRole roles={['admin']}><VirtualSwitchMtu /></RequireRole>} />
        <Route path="/configure/post-deployment" element={<RequireRole roles={['admin']}><PostDeployment /></RequireRole>} />
        <Route path="/configure/post-deployment/runs" element={<RequireRole roles={['admin']}><PostDeploymentRuns /></RequireRole>} />
        <Route path="/configure/ahv-uplink-migration" element={
          <RequireRole roles={['admin']}><AhvUplinkMigration /></RequireRole>
        } />
        <Route path="/workflows/cluster-storage-standard" element={
          <RequireRole roles={['admin']}><ClusterStorageStandard /></RequireRole>
        } />
        <Route path="/workflows/unregister-pe-from-pc" element={
          <RequireRole roles={['admin']}><UnregisterPeFromPc /></RequireRole>
        } />
        <Route path="/workflows/:id" element={
          <RequireRole roles={['admin', 'operator']}><WorkflowDetail /></RequireRole>
        } />
        <Route path="/scripts" element={
          <RequireRole roles={['admin', 'operator']}><Scripts /></RequireRole>
        } />
        <Route path="/configs" element={
          <RequireRole roles={['admin', 'operator', 'viewer']}><ConfigFiles /></RequireRole>
        } />
        <Route path="/yaml-studio" element={
          <RequireRole roles={['admin', 'operator', 'viewer']}><YamlStudio /></RequireRole>
        } />
        <Route path="/executions" element={
          <RequireRole roles={['admin', 'operator', 'viewer']}><Executions /></RequireRole>
        } />
        <Route path="/jobs" element={
          <RequireRole roles={['admin', 'operator', 'viewer']}><Jobs /></RequireRole>
        } />
        <Route path="/settings" element={
          <RequireRole roles={['admin', 'operator']}><Settings /></RequireRole>
        } />
        <Route path="/users" element={
          <RequireRole roles={['admin']}><UserRoles /></RequireRole>
        } />
        <Route path="/pipelines" element={
          <RequireRole roles={['admin', 'operator', 'viewer']}><Pipelines /></RequireRole>
        } />
        <Route path="/drift" element={
          <RequireRole roles={['admin', 'operator', 'viewer']}><DriftDetection /></RequireRole>
        } />
        <Route path="/audit-log" element={
          <RequireRole roles={['admin']}><AuditLog /></RequireRole>
        } />
        <Route path="/schedules" element={
          <RequireRole roles={['admin', 'operator', 'viewer']}><Schedules /></RequireRole>
        } />
        <Route path="/parallel" element={
          <RequireRole roles={['admin', 'operator', 'viewer']}><ParallelExecution /></RequireRole>
        } />
        <Route path="/validation-evidence" element={
          <RequireRole roles={['admin', 'operator', 'viewer']}><ValidationEvidence /></RequireRole>
        } />
        <Route path="/appliance" element={
          <RequireRole roles={['admin', 'operator', 'viewer']}><Appliance /></RequireRole>
        } />
        <Route path="/upgrade-advisor" element={
          <RequireRole roles={['admin', 'operator', 'viewer']}><UpgradeAdvisor /></RequireRole>
        } />
        <Route path="/approvals" element={
          <RequireRole roles={['admin', 'operator', 'viewer']}><Approvals /></RequireRole>
        } />

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes></RoleBoundary>
    </BrowserRouter>
  )
}
