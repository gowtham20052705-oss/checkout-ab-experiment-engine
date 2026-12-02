import React, { useState, useMemo } from 'react'
import { Copy, Check, Database } from 'lucide-react'

const C = { cyan:'#38bdf8', emerald:'#34d399', violet:'#a78bfa', amber:'#fbbf24', coral:'#f87171' }

const QUERY_LABELS = {
  '01_funnel_pre_vs_post': '01 · Funnel Pre vs Post',
  '02_kitagawa_mix_vs_rate': '02 · Kitagawa Decomposition',
  '03_payment_method_failure_root_cause': '03 · Failure Root-Cause',
  '04_daily_trend_and_rolling_sla': '04 · Daily Trend & Rolling SLA',
  '05_merchant_take_rate_waterfall': '05 · Merchant Take-Rate Waterfall',
  '06_ab_primary_and_guardrails': '06 · A/B Primary & Guardrails',
  '07_ab_heterogeneous_segments': '07 · HTE Segments',
  '08_user_revenue_pareto_deciles': '08 · Revenue Pareto Deciles',
}

export default function WarehouseTab({ data }) {
  const [activeQuery, setActiveQuery] = useState('01_funnel_pre_vs_post')
  const [copied, setCopied] = useState(false)
  const [platform, setPlatform] = useState('All')

  const sqlQueries = data.sql_queries || {}
  const sessions = data.sampled_sessions || []
  const currentSQL = sqlQueries[activeQuery] || '-- SQL not loaded'

  const filteredSessions = useMemo(() =>
    sessions.filter(r => platform === 'All' || r.platform === platform), [sessions, platform])

  const copySQL = () => {
    navigator.clipboard.writeText(currentSQL)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <div>
      <div className="card">
        <div className="card-title">SQL Query Workbench — 8 Production DuckDB Queries</div>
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
        <div className="card-title">Live Session Explorer — 150 Sampled Checkout Sessions</div>
        <div className="slicer-wrap">
          {['All','Android','iOS','Web'].map(p => (
            <button key={p} className={`slicer-btn ${platform === p ? 'active' : ''}`} onClick={() => setPlatform(p)}>{p}</button>
          ))}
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
