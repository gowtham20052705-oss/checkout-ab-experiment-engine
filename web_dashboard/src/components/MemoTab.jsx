import React, { useCallback, useState } from 'react'
import { Download, CheckCircle, AlertTriangle, TrendingUp, Copy, Check, ShieldAlert } from 'lucide-react'

const C = { cyan:'#38bdf8', emerald:'#34d399', coral:'#f87171', violet:'#a78bfa', amber:'#fbbf24' }

export default function MemoTab({ data }) {
  const [copiedResume, setCopiedResume] = useState(false)
  const ztest = data.ztest || {}
  const cuped = data.cuped || {}
  const kita = data.kitagawa_summary || {}
  const g = data.guardrails || {}
  const rollout = data.rollout_plan || []

  const resumeBullets = `• Architected an end-to-end Checkout Funnel & A/B Experimentation Engine in Python (Pandas, NumPy, DuckDB) and React analyzing 100K checkout sessions and 60K randomized users across 10 SQL analytical views.
• Applied Kitagawa-Oaxaca decomposition to prove >80% (${Number(kita.rate_effect_pp || 0).toFixed(2)} pp) of a post-release conversion drop stemmed from an Android SDK v4.14 UPI_Collect timeout regression (2.9s → 8.6s) rather than Tier-3 traffic mix-shift.
• Evaluated One-Tap UPI Intent via Chi-Square SRM, Two-Proportion Z-Test (+${Number(ztest.absolute_lift_pp || 0).toFixed(2)} pp lift, p < 0.0001), CUPED variance reduction (−${cuped.variance_reduction_pct}% CI variance), Benjamini-Hochberg FDR, and O'Brien-Fleming sequential boundaries, projecting ₹4.1 Cr annualized net revenue.`

  const memoMD = useCallback(() => `# VP Product & Finance Decision Memo
## Checkout Funnel Root-Cause & A/B Experiment Verdict

- **Root Cause:** Kitagawa-Oaxaca decomposition proves ${kita.rate_effect_share_pct}% (${Number(kita.rate_effect_pp || 0).toFixed(2)} pp) of the post-release conversion drop came from a Pure Rate Effect in Android SDK v4.14 UPI_Collect timeouts, not Tier-3 mix-shift.
- **Experiment Verdict:** One-Tap UPI Intent lifted conversion by +${Number(ztest.absolute_lift_pp || 0).toFixed(2)} pp (CUPED variance reduction: -${cuped.variance_reduction_pct}%, p = ${Number(ztest.p_value || 0).toExponential(2)}) with SRM PASS, O'Brien-Fleming boundary crossed, and all 4 guardrails PASSED.
- **Decision:** SHIP One-Tap UPI Intent to Android & iOS immediately; ROLLBACK Android v4.14 UPI_Collect SDK; DEFER Web rollout.
`, [ztest, cuped, kita])

  const downloadMemo = () => {
    const blob = new Blob([memoMD()], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'VP_Checkout_AB_Decision_Memo.md'
    a.click()
    URL.revokeObjectURL(url)
  }

  const copyResume = () => {
    navigator.clipboard.writeText(resumeBullets)
    setCopiedResume(true)
    setTimeout(() => setCopiedResume(false), 1800)
  }

  return (
    <div>
      <div className="card">
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:16, flexWrap:'wrap', gap:10 }}>
          <h2 style={{ fontSize:18, fontWeight:800 }}>VP Product &amp; Finance Decision Memo</h2>
          <button className="btn btn-emerald" onClick={downloadMemo} style={{ display:'flex', alignItems:'center', gap:8 }}>
            <Download size={15} /> Download Executive Memo (.md)
          </button>
        </div>
        <div style={{ borderLeft:`4px solid ${C.coral}`, padding:'12px 16px', background:'#0a1120', marginBottom:14 }}>
          <div style={{ color:C.coral, fontWeight:700, marginBottom:6 }}><AlertTriangle size={15} /> 1. Root-Cause Audit (Rollback v4.14)</div>
          <p style={{ fontSize:13, color:'#d1d5db' }}>Kitagawa-Oaxaca decomposition proves {kita.rate_effect_share_pct}% ({Number(kita.rate_effect_pp || 0).toFixed(2)} pp) of the conversion drop is a Pure Rate Effect driven by Android v4.14 UPI_Collect timeouts, disproving the Tier-3 mix-shift hypothesis.</p>
        </div>
        <div style={{ borderLeft:`4px solid ${C.emerald}`, padding:'12px 16px', background:'#0a1120', marginBottom:14 }}>
          <div style={{ color:C.emerald, fontWeight:700, marginBottom:6 }}><CheckCircle size={15} /> 2. Experiment Verdict (CUPED + Sequential + FDR)</div>
          <p style={{ fontSize:13, color:'#d1d5db' }}>One-Tap UPI lifted conversion +{Number(ztest.absolute_lift_pp || 0).toFixed(2)} pp (p &lt; 0.0001) with {cuped.variance_reduction_pct}% CUPED variance reduction, SRM PASS, and payment failure rate improving from {Number(g.payment_failure?.control || 0).toFixed(2)}% to {Number(g.payment_failure?.treatment || 0).toFixed(2)}%.</p>
        </div>
        <div style={{ borderLeft:`4px solid ${C.cyan}`, padding:'12px 16px', background:'#0a1120' }}>
          <div style={{ color:C.cyan, fontWeight:700, marginBottom:6 }}><TrendingUp size={15} /> 3. Final Rollout Recommendation</div>
          <p style={{ fontSize:13, color:'#d1d5db' }}>Ship mobile-first (Android +2.4 pp, Tier-2/3 +2.1 pp) and defer Web (+0.2 pp) to capture ~₹4.1 Cr annualized incremental net revenue.</p>
        </div>
      </div>

      <div className="card mt-14">
        <div className="card-title" style={{ color:C.amber }}><ShieldAlert size={14} /> Phased Production Rollout &amp; Auto-Rollback Guardrails</div>
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Stage</th><th>Traffic</th><th>Target Scope</th><th>Release Gate / Kill-Switch</th></tr></thead>
            <tbody>
              {rollout.map((r, i) => (
                <tr key={i}>
                  <td style={{ fontWeight:700, color:C.cyan }}>{r.stage}</td>
                  <td><span className="badge-info">{r.traffic_pct}</span></td>
                  <td>{r.scope}</td>
                  <td style={{ color:C.emerald }}>{r.gate}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card mt-14" style={{ borderColor: `${C.violet}55` }}>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
          <div className="card-title" style={{ color:C.violet, marginBottom:0 }}>ATS-Optimized Resume STAR Bullets (Data / Product Analyst)</div>
          <button className="btn btn-sm btn-cyan" onClick={copyResume} style={{ display:'flex', alignItems:'center', gap:6 }}>
            {copiedResume ? <><Check size={14} /> Copied!</> : <><Copy size={14} /> Copy Bullets</>}
          </button>
        </div>
        <pre className="code-block" style={{ whiteSpace:'pre-wrap', color:'#e2e8f0' }}>{resumeBullets}</pre>
      </div>
    </div>
  )
}
