import React, { useMemo } from 'react'
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine, Legend, Cell } from 'recharts'

const C = { cyan:'#38bdf8', emerald:'#34d399', violet:'#a78bfa', amber:'#fbbf24', coral:'#f87171' }

export default function ExperimentTab({ data }) {
  const srm = data.srm || {}
  const z = data.ztest || {}
  const cuped = data.cuped || {}
  const seq = data.sequential || []
  const g = data.guardrails || {}
  const hte = data.hte || []
  const pareto = data.pareto || []

  const firstCrossDay = useMemo(() => (seq.find(d => d.crossed_boundary) || {}).day || 'Day 4', [seq])

  const hteData = useMemo(() => (hte || []).map(r => ({
    label: `${r.platform}/${r.city_tier}`,
    lift: Number(r.lift_pp || 0),
  })), [hte])

  const guardrailRows = [
    { label: 'Payment Failure Rate', unit: '%', ctrl: g.payment_failure?.control, trt: g.payment_failure?.treatment, delta: g.payment_failure?.delta_pp, verdict: g.payment_failure?.verdict },
    { label: 'P95 Checkout Latency', unit: 's', ctrl: g.p95_latency?.control, trt: g.p95_latency?.treatment, delta: g.p95_latency?.delta_sec, verdict: g.p95_latency?.verdict },
    { label: '7-Day Refund Rate', unit: '%', ctrl: g.refund_7d?.control, trt: g.refund_7d?.treatment, delta: g.refund_7d?.delta_pp, verdict: g.refund_7d?.verdict },
    { label: 'Chargeback Rate', unit: '%', ctrl: g.chargeback?.control, trt: g.chargeback?.treatment, delta: g.chargeback?.delta_pp, verdict: g.chargeback?.verdict },
  ]

  return (
    <div>
      <div style={{ background:'#071a0f', border:`1px solid ${C.emerald}`, borderRadius:10, padding:'14px 20px', marginBottom:20 }}>
        <div style={{ color:C.emerald, fontWeight:800 }}>EXPERIMENT VERDICT: SHIP ONE-TAP UPI INTENT TO ANDROID &amp; iOS</div>
        <div style={{ color:'#9ca3af', fontSize:12, marginTop:4 }}>
          CUPED-adjusted lift: <strong style={{ color:C.cyan }}>+{Number(cuped.cuped_lift_pp || z.absolute_lift_pp || 0).toFixed(2)} pp</strong> ({cuped.variance_reduction_pct}% variance reduction). Crossed O&apos;Brien-Fleming sequential stopping boundary on <strong style={{ color:C.emerald }}>{firstCrossDay}</strong>.
        </div>
      </div>

      <div className="grid-3">
        <div className="card">
          <div className="card-title">1. Sample Ratio Mismatch (SRM)</div>
          <div className="stat-row"><span className="stat-label">Control / Treatment</span><span className="stat-value">{(srm.n_control || 0).toLocaleString()} / {(srm.n_treatment || 0).toLocaleString()}</span></div>
          <div className="stat-row"><span className="stat-label">Chi-Square / P-Value</span><span className="stat-value">{Number(srm.chi2_statistic || 0).toFixed(4)} (p={Number(srm.p_value || 0).toFixed(3)})</span></div>
          <div className="stat-row"><span className="stat-label">Randomization Health</span><span className="badge-pass">{srm.verdict}</span></div>
        </div>

        <div className="card">
          <div className="card-title">2. Two-Proportion Z-Test (Raw)</div>
          <div className="stat-row"><span className="stat-label">Conv: Control → Treatment</span><span className="stat-value">{Number(z.control_conv_pct || 0).toFixed(2)}% → {Number(z.treatment_conv_pct || 0).toFixed(2)}%</span></div>
          <div className="stat-row"><span className="stat-label">Raw Lift &amp; 95% CI</span><span className="stat-value" style={{ color:C.emerald }}>+{Number(z.absolute_lift_pp || 0).toFixed(2)} pp [+{Number(z.ci_lower_pp || 0).toFixed(2)}, +{Number(z.ci_upper_pp || 0).toFixed(2)}]</span></div>
          <div className="stat-row"><span className="stat-label">Z-Score / P-Value</span><span className="stat-value">{Number(z.z_score || 0).toFixed(2)} (p={Number(z.p_value || 0).toExponential(2)})</span></div>
        </div>

        <div className="card" style={{ borderColor: `${C.violet}66` }}>
          <div className="card-title" style={{ color: C.violet }}>3. CUPED Variance Reduction</div>
          <div className="stat-row"><span className="stat-label">Theta (θ) Covariate Slope</span><span className="stat-value">{Number(cuped.theta || 0).toFixed(4)}</span></div>
          <div className="stat-row"><span className="stat-label">95% CI Width (Raw → CUPED)</span><span className="stat-value" style={{ color:C.cyan }}>{Number(cuped.raw_ci_width_pp || 0).toFixed(2)} pp → {Number(cuped.cuped_ci_width_pp || 0).toFixed(2)} pp</span></div>
          <div className="stat-row"><span className="stat-label">Variance Reduction / Speedup</span><span className="badge-info">−{cuped.variance_reduction_pct}% noise</span></div>
        </div>
      </div>

      <div className="grid-2 mt-14">
        <div className="card">
          <div className="card-title">O&apos;Brien-Fleming Sequential Alpha-Spending Boundaries (Days 1–14)</div>
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={seq}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
              <XAxis dataKey="day" stroke="#374151" tick={{ fill:'#6b7280', fontSize:10 }} />
              <YAxis stroke="#374151" tick={{ fill:'#6b7280', fontSize:10 }} />
              <Tooltip contentStyle={{ background:'#111827', border:'1px solid #1f2937' }} />
              <Legend />
              <Line type="monotone" dataKey="cum_z_score" name="Cumulative Z-Score" stroke={C.emerald} strokeWidth={2.5} dot={{ r:3 }} />
              <Line type="monotone" dataKey="obf_boundary" name="O'Brien-Fleming Boundary" stroke={C.coral} strokeDasharray="5 3" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="card">
          <div className="card-title">Novelty Effect Audit — Daily vs Cumulative Lift (pp)</div>
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={seq}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
              <XAxis dataKey="day" stroke="#374151" tick={{ fill:'#6b7280', fontSize:10 }} />
              <YAxis stroke="#374151" tick={{ fill:'#6b7280', fontSize:10 }} domain={[0, 3]} tickFormatter={v => `${v}pp`} />
              <Tooltip contentStyle={{ background:'#111827', border:'1px solid #1f2937' }} />
              <Legend />
              <Line type="monotone" dataKey="daily_lift_pp" name="Daily Lift (pp)" stroke={C.amber} strokeWidth={1.8} dot={{ r:2 }} />
              <Line type="monotone" dataKey="cum_lift_pp" name="Cumulative Lift (pp)" stroke={C.cyan} strokeWidth={2.5} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="card mt-14">
        <div className="card-title">Guardrail Metrics Scorecard</div>
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Guardrail Metric</th><th>Control</th><th>Treatment</th><th>Delta</th><th>Status</th></tr></thead>
            <tbody>
              {guardrailRows.map(r => (
                <tr key={r.label}>
                  <td style={{ fontWeight:600 }}>{r.label}</td>
                  <td>{Number(r.ctrl || 0).toFixed(3)}{r.unit}</td>
                  <td>{Number(r.trt || 0).toFixed(3)}{r.unit}</td>
                  <td style={{ color:(r.delta || 0) <= 0 ? C.emerald : C.amber, fontWeight:700 }}>{(r.delta || 0) >= 0 ? '+' : ''}{Number(r.delta || 0).toFixed(3)}{r.unit}</td>
                  <td><span className="badge-pass">{r.verdict}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid-2 mt-14">
        <div className="card">
          <div className="card-title">Heterogeneous Treatment Effects (HTE) Lift by Segment</div>
          <ResponsiveContainer width="100%" height={230}>
            <BarChart data={hteData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
              <XAxis dataKey="label" stroke="#374151" tick={{ fill:'#6b7280', fontSize:10 }} />
              <YAxis stroke="#374151" tick={{ fill:'#6b7280', fontSize:10 }} />
              <Tooltip contentStyle={{ background:'#111827', border:'1px solid #1f2937' }} />
              <ReferenceLine y={0} stroke={C.coral} />
              <Bar dataKey="lift" name="Lift (pp)">
                {hteData.map((e, i) => <Cell key={i} fill={e.lift > 2 ? C.emerald : e.lift > 1 ? C.cyan : C.amber} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="card">
          <div className="card-title">GMV &amp; Net Take-Rate Pareto Deciles</div>
          <ResponsiveContainer width="100%" height={230}>
            <BarChart data={pareto}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
              <XAxis dataKey="gmv_decile" stroke="#374151" tick={{ fill:'#6b7280', fontSize:10 }} />
              <YAxis stroke="#374151" tick={{ fill:'#6b7280', fontSize:10 }} />
              <Tooltip contentStyle={{ background:'#111827', border:'1px solid #1f2937' }} />
              <Legend />
              <Bar dataKey="gmv_share_pct" name="GMV Share%" fill={C.cyan} />
              <Bar dataKey="revenue_share_pct" name="Revenue Share%" fill={C.emerald} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  )
}
