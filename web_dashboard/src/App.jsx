import React, { useState, useMemo } from 'react'
import { LayoutDashboard, GitBranch, FlaskConical, Sliders, Database, FileText } from 'lucide-react'
import DATA from './data/experimentData.json'
import ExecutiveTab from './components/ExecutiveTab.jsx'
import RootCauseTab from './components/RootCauseTab.jsx'
import ExperimentTab from './components/ExperimentTab.jsx'
import SimulatorTab from './components/SimulatorTab.jsx'
import WarehouseTab from './components/WarehouseTab.jsx'
import MemoTab from './components/MemoTab.jsx'

const TABS = [
  { id: 'exec', label: 'Executive', Icon: LayoutDashboard },
  { id: 'root', label: 'Root Cause', Icon: GitBranch },
  { id: 'exp', label: 'A/B Lab', Icon: FlaskConical },
  { id: 'sim', label: 'Simulator', Icon: Sliders },
  { id: 'wh', label: 'SQL Warehouse', Icon: Database },
  { id: 'memo', label: 'Decision Memo', Icon: FileText },
]

export default function App() {
  const [activeTab, setActiveTab] = useState('exec')
  const [segment, setSegment] = useState('All Segments')

  const filteredMerchants = useMemo(() => {
    const rows = DATA.merchant_waterfall || []
    return segment === 'All Segments' ? rows : rows.filter(r => r.segment === segment)
  }, [segment])

  return (
    <div className="app-shell">
      <header className="top-bar">
        <h1>Checkout A/B Experiment Engine</h1>
        <span className="badge">
          Fintech BI · {(DATA.meta?.total_sessions || 0).toLocaleString()} sessions · {(DATA.meta?.total_ab_users || 0).toLocaleString()} users
        </span>
      </header>
      <nav className="tab-bar">
        {TABS.map(({ id, label, Icon }) => (
          <button key={id} className={`tab-btn ${activeTab === id ? 'active' : ''}`} onClick={() => setActiveTab(id)}>
            <Icon size={14} /> {label}
          </button>
        ))}
      </nav>
      <main className="tab-content">
        {activeTab === 'exec' && <ExecutiveTab data={DATA} segment={segment} setSegment={setSegment} merchants={filteredMerchants} />}
        {activeTab === 'root' && <RootCauseTab data={DATA} />}
        {activeTab === 'exp' && <ExperimentTab data={DATA} />}
        {activeTab === 'sim' && <SimulatorTab data={DATA} />}
        {activeTab === 'wh' && <WarehouseTab data={DATA} />}
        {activeTab === 'memo' && <MemoTab data={DATA} />}
      </main>
    </div>
  )
}
