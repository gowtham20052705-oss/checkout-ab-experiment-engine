import React, { useState, useMemo } from 'react'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts'

const C = { cyan:'#38bdf8', emerald:'#34d399', violet:'#a78bfa', amber:'#fbbf24', coral:'#f87171' }

export default function RootCauseTab({ data }) {
  const [platform, setPlatform] = useState('All')
  const [pmFilter, setPmFilter] = useState('All')

  const funnel = data.funnel || []
  const kita = data.kitagawa || []
  const kitaSumm = data.kitagawa_summary || {}
  const rc = data.root_cause || []
  const lp = data.latency_proof || []

  const kitaBarData = useMemo(() => (kita || [])
    .filter(r => r.platform !== 'TOTAL')
    .map(r => ({
      label: `${r.platform}/${r.city_tier}`,
      rateEffect: Number(r.rate_effect_pp || 0),
      mixEffect: Number(r.mix_effect_pp || 0),
    })), [kita])

  const rcFiltered = useMemo(() => (rc || []).filter(r =>
    (platform === 'All' || r.platform === platform) && (pmFilter === 'All' || r.payment_method === pmFilter)
  ), [rc, platform, pmFilter])

  const preLP = (lp || []).find(r => r.period === 'Pre-Release') || {}
  const postLP = (lp || []).find(r => r.period === 'Post-Release') || {}

  return (
    <div>
      <div style={{ background:'#1a0a0a', border:`1px solid ${C.coral}`, borderRadius:10, padding:'14px 20px', marginBottom:20 }}>
        <div style={{ color:C.coral, fontWeight:800 }}>ROOT CAUSE ISOLATED: Android SDK v4.14 UPI_Collect Timeout Regression</div>
        <div style={{ color:'#9ca3af', fontSize:12, marginTop:4 }}>
          Android UPI_Collect latency jumped from <strong style={{ color:C.amber }}>{Number(preLP.android_upi_collect_p50 || 0).toFixed(1)}s to {Number(postLP.android_upi_collect_p50 || 0).toFixed(1)}s</strong> post-release, accounting for {kitaSumm.rate_effect_share_pct}% of the conversion drop.
        </div>
      </div>

      <div className="card">
        <div className="card-title">4-Stage Checkout Funnel — Pre vs Post Release</div>
        <div className="grid-4">
          {funnel.map(s => {
            const d = Number(s.delta_pp || 0)
            return (
              <div key={s.stage} style={{ background:'#0d1424', border:`1px solid ${d < -1 ? C.coral : '#1f2937'}`, borderRadius:8, padding:14, textAlign:'center' }}>
                <div style={{ fontSize:11, color:'#6b7280' }}>{s.stage}</div>
                <div style={{ display:'flex', justifyContent:'space-around', margin:'8px 0' }}>
                  <div><div style={{ fontSize:10, color:C.cyan }}>Pre</div><div style={{ fontWeight:800, color:C.cyan }}>{s.pre_release_pct}%</div></div>
                  <div><div style={{ fontSize:10, color:C.amber }}>Post</div><div style={{ fontWeight:800, color:C.amber }}>{s.post_release_pct}%</div></div>
                </div>
                <div style={{ fontSize:12, fontWeight:700, color: d < 0 ? C.coral : C.emerald }}>{d >= 0 ? '+' : ''}{d.toFixed(2)} pp</div>
              </div>
            )
          })}
        </div>
      </div>

      <div className="grid-2 mt-14">
        <div className="card">
          <div className="card-title">Kitagawa-Oaxaca Rate vs. Mix-Shift Decomposition</div>
          <div className="stat-row"><span className="stat-label">Total Conversion Delta</span><span className="stat-value" style={{ color:C.coral }}>{Number(kitaSumm.total_conversion_delta_pp || 0).toFixed(4)} pp</span></div>
          <div className="stat-row"><span className="stat-label">Pure Rate Effect (SDK Regression)</span><span className="stat-value" style={{ color:C.coral }}>{Number(kitaSumm.rate_effect_pp || 0).toFixed(4)} pp ({kitaSumm.rate_effect_share_pct}%)</span></div>
          <div className="stat-row"><span className="stat-label">Mix-Shift Effect (Tier-3 Traffic)</span><span className="stat-value" style={{ color:C.amber }}>{Number(kitaSumm.mix_effect_pp || 0).toFixed(4)} pp ({kitaSumm.mix_effect_share_pct}%)</span></div>
        </div>
        <div className="card">
          <div className="card-title">Segment Rate vs Mix-Shift Chart</div>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={kitaBarData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
              <XAxis dataKey="label" stroke="#374151" tick={{ fill:'#6b7280', fontSize:10 }} />
              <YAxis stroke="#374151" tick={{ fill:'#6b7280', fontSize:10 }} />
              <Tooltip contentStyle={{ background:'#111827', border:'1px solid #1f2937' }} />
              <Legend />
              <Bar dataKey="rateEffect" name="Rate Effect (pp)" fill={C.coral} />
              <Bar dataKey="mixEffect" name="Mix Effect (pp)" fill={C.amber} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="card mt-14">
        <div className="card-title">Platform x Payment Method Failure Matrix</div>
        <div className="slicer-wrap">
          {['All','Android','iOS','Web'].map(p => <button key={p} className={`slicer-btn ${platform === p ? 'active' : ''}`} onClick={() => setPlatform(p)}>{p}</button>)}
          {['All','UPI_Intent','UPI_Collect','Card','BNPL','NetBanking'].map(p => <button key={p} className={`slicer-btn ${pmFilter === p ? 'active' : ''}`} onClick={() => setPmFilter(p)}>{p}</button>)}
        </div>
        <div className="table-wrap" style={{ maxHeight: 320 }}>
          <table className="data-table">
            <thead><tr><th>Period</th><th>Platform</th><th>Payment</th><th>Sessions</th><th>Conv%</th><th>P50 Lat</th><th>P95 Lat</th><th>UPI Timeout%</th><th>Total Fail%</th></tr></thead>
            <tbody>
              {rcFiltered.map((r, i) => (
                <tr key={i}>
                  <td><span className={r.period === 'Pre-Release' ? 'badge-pass' : 'badge-fail'}>{r.period}</span></td>
                  <td>{r.platform}</td>
                  <td>{r.payment_method}</td>
                  <td>{(r.sessions || 0).toLocaleString()}</td>
                  <td style={{ color: (r.conv_pct || 0) < 10 ? C.coral : C.emerald, fontWeight:700 }}>{Number(r.conv_pct || 0).toFixed(2)}%</td>
                  <td>{Number(r.p50_latency_sec || 0).toFixed(2)}s</td>
                  <td>{Number(r.p95_latency_sec || 0).toFixed(2)}s</td>
                  <td>{Number(r.upi_timeout_pct || 0).toFixed(1)}%</td>
                  <td>{Number(r.total_failure_pct || 0).toFixed(1)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
