import React, { useState, useMemo } from 'react'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts'

const C = { cyan:'#38bdf8', emerald:'#34d399', violet:'#a78bfa', amber:'#fbbf24' }

export default function SimulatorTab({ data }) {
  const [oneTapPct, setOneTapPct] = useState(80)
  const [smartRetryPct, setSmartRetryPct] = useState(45)
  const [mdrOpt, setMdrOpt] = useState(0.15)
  const [mobileOnly, setMobileOnly] = useState(true)

  const [mde, setMde] = useState(1.0)
  const [alpha, setAlpha] = useState(0.05)
  const [power, setPower] = useState(0.80)
  const [baseConv, setBaseConv] = useState(15.60)

  const kpi = data.kpi || {}
  const ztest = data.ztest || {}
  const monthlyGMV = (Number(kpi.total_gmv_cr || 0) * 1e7) / 2
  const baseConvRate = Number(kpi.overall_conv_pct || 0) / 100
  const liftPp = Number(ztest.absolute_lift_pp || 0) / 100

  const sim = useMemo(() => {
    const reach = mobileOnly ? 0.75 : 1.0
    const addlGMVMonthly = monthlyGMV * liftPp * reach * (oneTapPct / 100)
    const smartRetryGMV = (100000 / 60) * baseConvRate * 0.06 * (smartRetryPct / 100) * 900 * 30
    const mdrRevLift = (monthlyGMV * baseConvRate) * (mdrOpt / 100) * 0.015
    const totalMonthly = addlGMVMonthly * 0.018 + smartRetryGMV * 0.018 + mdrRevLift
    return {
      addlGMVMonthly: Math.round(addlGMVMonthly),
      smartRetryGMV: Math.round(smartRetryGMV),
      totalMonthly: Math.round(totalMonthly),
      annualisedNet: Math.round(totalMonthly * 12),
    }
  }, [oneTapPct, smartRetryPct, mdrOpt, mobileOnly, monthlyGMV, liftPp, baseConvRate])

  const sampleSize = useMemo(() => {
    const zA = alpha === 0.05 ? 1.960 : alpha === 0.01 ? 2.576 : 1.645
    const zB = power === 0.80 ? 0.842 : power === 0.90 ? 1.282 : 1.645
    const p1 = baseConv / 100
    const p2 = p1 + mde / 100
    const pBar = (p1 + p2) / 2
    const n = Math.ceil(2 * pBar * (1 - pBar) * Math.pow(zA + zB, 2) / Math.pow(p2 - p1, 2))
    return { n, totalN: n * 2, days: Math.ceil((n * 2) / 3000) }
  }, [mde, alpha, power, baseConv])

  const revChart = [
    { label: 'One-Tap UPI', value: Number((sim.addlGMVMonthly * 0.018 / 1e5).toFixed(2)), fill: C.cyan },
    { label: 'Smart Retry', value: Number((sim.smartRetryGMV * 0.018 / 1e5).toFixed(2)), fill: C.violet },
    { label: 'MDR Opt', value: Number((sim.totalMonthly / 1e5).toFixed(2)), fill: C.emerald },
  ]

  return (
    <div className="grid-2">
      <div className="card">
        <div className="card-title">One-Tap UPI Rollout &amp; Revenue Impact Simulator</div>
        <div className="slicer-wrap">
          <button className={`slicer-btn ${mobileOnly ? 'active' : ''}`} onClick={() => setMobileOnly(true)}>Mobile-Only (Android + iOS)</button>
          <button className={`slicer-btn ${!mobileOnly ? 'active' : ''}`} onClick={() => setMobileOnly(false)}>All Platforms</button>
        </div>
        {[
          { label: 'One-Tap Rollout %', val: oneTapPct, set: setOneTapPct, min: 0, max: 100, step: 5, unit: '%' },
          { label: 'Smart Retry Recovery %', val: smartRetryPct, set: setSmartRetryPct, min: 0, max: 100, step: 5, unit: '%' },
          { label: 'MDR Optimization (pp)', val: mdrOpt, set: setMdrOpt, min: 0, max: 1, step: 0.05, unit: ' pp' },
        ].map(s => (
          <div key={s.label} style={{ marginBottom: 14 }}>
            <div style={{ display:'flex', justifyContent:'space-between', fontSize:12, marginBottom:4 }}>
              <span>{s.label}</span><span style={{ color:C.cyan, fontWeight:700 }}>{s.val}{s.unit}</span>
            </div>
            <input type="range" className="slider" min={s.min} max={s.max} step={s.step} value={s.val} onChange={e => s.set(Number(e.target.value))} />
          </div>
        ))}
        <div className="divider" />
        <div className="stat-row"><span className="stat-label">Incremental Monthly GMV</span><span className="stat-value" style={{ color:C.cyan }}>₹{(sim.addlGMVMonthly / 1e5).toFixed(1)} L</span></div>
        <div className="stat-row"><span className="stat-label">Total Monthly Net Revenue</span><span className="stat-value" style={{ color:C.emerald }}>₹{(sim.totalMonthly / 1e5).toFixed(2)} L</span></div>
        <div className="stat-row"><span className="stat-label">Annualized Incremental Net Profit</span><span className="stat-value" style={{ color:C.amber, fontSize:16 }}>₹{(sim.annualisedNet / 1e7).toFixed(2)} Cr</span></div>
      </div>

      <div className="card">
        <div className="card-title">Monthly Uplift Breakdown &amp; A/B Power Calculator</div>
        <ResponsiveContainer width="100%" height={180}>
          <BarChart data={revChart}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
            <XAxis dataKey="label" stroke="#374151" tick={{ fill:'#6b7280', fontSize:11 }} />
            <YAxis stroke="#374151" tick={{ fill:'#6b7280', fontSize:10 }} />
            <Tooltip contentStyle={{ background:'#111827', border:'1px solid #1f2937' }} />
            <Bar dataKey="value" radius={[6,6,0,0]}>
              {revChart.map((r, i) => <Cell key={i} fill={r.fill} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
        <div className="divider" />
        <div style={{ marginBottom: 10 }}>
          <div style={{ display:'flex', justifyContent:'space-between', fontSize:12 }}><span>Baseline Conversion %</span><span>{baseConv}%</span></div>
          <input type="range" className="slider" min={5} max={40} step={0.5} value={baseConv} onChange={e => setBaseConv(Number(e.target.value))} />
        </div>
        <div style={{ marginBottom: 10 }}>
          <div style={{ display:'flex', justifyContent:'space-between', fontSize:12 }}><span>Minimum Detectable Effect (MDE)</span><span>{mde} pp</span></div>
          <input type="range" className="slider" min={0.2} max={5} step={0.1} value={mde} onChange={e => setMde(Number(e.target.value))} />
        </div>
        <div style={{ background:'#0d1424', borderRadius:8, padding:12, textAlign:'center' }}>
          <div style={{ fontSize:11, color:'#6b7280' }}>Required Sample Size Per Arm (alpha={alpha}, power={power})</div>
          <div style={{ fontSize:26, fontWeight:800, color:C.emerald }}>{sampleSize.n.toLocaleString()} users</div>
          <div style={{ fontSize:12, color:'#9ca3af' }}>Total: {sampleSize.totalN.toLocaleString()} users ({sampleSize.days} days at 3K DAU)</div>
        </div>
      </div>
    </div>
  )
}
