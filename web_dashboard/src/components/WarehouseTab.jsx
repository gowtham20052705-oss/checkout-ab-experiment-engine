import React, { useState, useMemo } from 'react'
import { Download, Play } from 'lucide-react'

const C = { cyan:'#38bdf8', emerald:'#34d399', violet:'#a78bfa', amber:'#fbbf24', coral:'#f87171' }

const QUERY_LABELS = {
  '01_funnel_pre_vs_post': '01 · Funnel Pre vs Post',
  '02_kitagawa_mix_vs_rate': '02 · Kitagawa Decomposition',
  '03_payment_method_failure_root_cause': '03 · Failure Root-Cause',
  '04_daily_trend_and_rolling_sla': '04 · Daily Trend & SLA',
  '05_merchant_take_rate_waterfall': '05 · Merchant Waterfall',
  '06_ab_primary_and_guardrails': '06 · A/B & Guardrails',
  '07_ab_heterogeneous_segments': '07 · HTE Segments',
  '08_user_revenue_pareto_deciles': '08 · Pareto Deciles',
  '09_cuped_covariate_summary': '09 · CUPED Covariates',
  '10_sequential_daily_lift': '10 · Sequential Lift',
}

export default function WarehouseTab({ data }) {
  const [activeQuery, setActiveQuery] = useState('01_funnel_pre_vs_post')
  const [copied, setCopied] = useState(false)
  const [platform, setPlatform] = useState('All')
  const [period, setPeriod] = useState('All')
  const [onlyFailed, setOnlyFailed] = useState(false)
  const [customFilter, setCustomFilter] = useState('SELECT * FROM checkout_sessions WHERE latency_sec > 5')
  const [queryNotice, setQueryNotice] = useState('Showing 10 production warehouse SQL definitions + live session slice.')

  const sqlQueries = data.sql_queries || {}
  const sessions = data.sampled_sessions || []
  const currentSQL = sqlQueries[activeQuery] || '-- SQL not loaded'

  const filteredSessions = useMemo(() => sessions.filter(r => {
    if (platform !== 'All' && r.platform !== platform) return false
    if (period !== 'All' && r.period !== period) return false
    if (onlyFailed && (!r.failure_reason || r.failure_reason === 'None')) return false
    return true
  }), [sessions, platform, period, onlyFailed])

  const copySQL = () => {
    navigator.clipboard.writeText(currentSQL)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  const runSandboxFilter = () => {
    const q = customFilter.toLowerCase()
    if (q.includes('fail') || q.includes("failure_reason != 'none'")) {
      setOnlyFailed(true)
      setQueryNotice('Applied filter: failure_reason != "None" (failed checkout attempts).')
    } else if (q.includes('android')) {
      setPlatform('Android')
      setQueryNotice('Applied filter: platform = "Android".')
    } else if (q.includes('ios')) {
      setPlatform('iOS')
      setQueryNotice('Applied filter: platform = "iOS".')
    } else if (q.includes('web')) {
      setPlatform('Web')
      setQueryNotice('Applied filter: platform = "Web".')
    } else if (q.includes('post-release')) {
      setPeriod('Post-Release')
      setQueryNotice('Applied filter: period = "Post-Release".')
    } else {
      setPlatform('All')
      setPeriod('All')
      setOnlyFailed(false)
      setQueryNotice('Reset filters across sampled sessions (250 rows).')
    }
  }

  const exportCSV = () => {
    const headers = ['session_id','session_date','period','platform','city_tier','payment_method','basket_value','latency_sec','stage_order_success','failure_reason']
    const lines = [headers.join(',')]
    for (const r of filteredSessions) {
      lines.push(headers.map(h => JSON.stringify(r[h] ?? '')).join(','))
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'sampled_checkout_sessions.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div>
      <div className="card">
        <div className="card-title">SQL Warehouse Workbench — 10 Production DuckDB Queries</div>
        <div className="slicer-wrap">
          {Object.keys(QUERY_LABELS).map(k => (
            <button key={k} className={`slicer-btn ${activeQuery === k ? 'active' : ''}`} onClick={() => setActiveQuery(k)}>{QUERY_LABELS[k]}</button>
          ))}
        </div>
        <div style={{ display:'flex', justifyContent:'flex-end', marginBottom:8 }}>
          <button className="btn btn-sm btn-cyan" onClick={copySQL}>{copied ? 'Copied!' : 'Copy SQL'}</button>
        </div>
        <pre className="code-block">{currentSQL}</pre>
      </div>

      <div className="card mt-14">
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12, flexWrap:'wrap', gap:8 }}>
          <div className="card-title" style={{ marginBottom:0 }}>Interactive Session Slice &amp; Filter Sandbox ({filteredSessions.length} rows)</div>
          <button className="btn btn-sm btn-emerald" onClick={exportCSV} style={{ display:'flex', alignItems:'center', gap:6 }}>
            <Download size={13} /> Export Slice (.csv)
          </button>
        </div>

        <div style={{ display:'flex', gap:8, marginBottom:12, flexWrap:'wrap' }}>
          <input
            value={customFilter}
            onChange={e => setCustomFilter(e.target.value)}
            style={{ flex:1, minWidth:240, background:'#060a12', border:'1px solid #1f2937', borderRadius:7, padding:'7px 12px', color:'#e2e8f0', fontFamily:'monospace', fontSize:12 }}
            placeholder="Try: SELECT * FROM checkout_sessions WHERE platform = 'Android'"
          />
          <button className="btn btn-sm btn-cyan" onClick={runSandboxFilter} style={{ display:'flex', alignItems:'center', gap:6 }}>
            <Play size={13} /> Apply Filter
          </button>
        </div>
        <div style={{ fontSize:12, color:C.cyan, marginBottom:12 }}>{queryNotice}</div>

        <div className="slicer-wrap">
          {['All','Android','iOS','Web'].map(p => (
            <button key={p} className={`slicer-btn ${platform === p ? 'active' : ''}`} onClick={() => setPlatform(p)}>{p}</button>
          ))}
          {['All','Pre-Release','Post-Release'].map(pr => (
            <button key={pr} className={`slicer-btn ${period === pr ? 'active' : ''}`} onClick={() => setPeriod(pr)}>{pr}</button>
          ))}
          <button className={`slicer-btn ${onlyFailed ? 'active' : ''}`} onClick={() => setOnlyFailed(v => !v)}>Failures Only</button>
        </div>

        <div className="table-wrap" style={{ maxHeight: 360 }}>
          <table className="data-table">
            <thead><tr><th>Session ID</th><th>Date</th><th>Period</th><th>Platform</th><th>Tier</th><th>Payment</th><th>Basket</th><th>Latency</th><th>Success</th><th>Failure</th></tr></thead>
            <tbody>
              {filteredSessions.map((r, i) => (
                <tr key={i}>
                  <td style={{ color:C.cyan }}>{r.session_id}</td>
                  <td>{String(r.session_date || '').slice(0, 10)}</td>
                  <td><span className={r.period === 'Pre-Release' ? 'badge-pass' : 'badge-fail'}>{r.period}</span></td>
                  <td>{r.platform}</td>
                  <td>{r.city_tier}</td>
                  <td>{r.payment_method}</td>
                  <td>₹{Number(r.basket_value || 0).toFixed(0)}</td>
                  <td>{Number(r.latency_sec || 0).toFixed(2)}s</td>
                  <td>{r.stage_order_success === 1 ? 'Yes' : 'No'}</td>
                  <td style={{ color:C.coral }}>{r.failure_reason !== 'None' ? r.failure_reason : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
