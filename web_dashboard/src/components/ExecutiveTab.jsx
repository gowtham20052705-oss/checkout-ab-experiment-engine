import React, { useMemo } from 'react'
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine, Legend } from 'recharts'
import { TrendingDown, TrendingUp, DollarSign, Zap } from 'lucide-react'

const C = { cyan:'#38bdf8', emerald:'#34d399', violet:'#a78bfa', amber:'#fbbf24', coral:'#f87171' }

function KPICard({ label, value, delta, deltaLabel, color, icon: Icon, prefix='', suffix='' }) {
  const isUp = (delta || 0) >= 0
  return (
    <div className="kpi-card">
      <div style={{ display:'flex', justifyContent:'space-between' }}>
        <span className="kpi-label">{label}</span>
        {Icon && <Icon size={16} color={color} />}
      </div>
      <div className="kpi-value" style={{ color }}>{prefix}{value}{suffix}</div>
      {delta !== undefined && (
        <div className={`kpi-delta ${isUp ? 'up' : 'down'}`}>
          {isUp ? '▲' : '▼'} {Math.abs(delta).toFixed(2)}{suffix} {deltaLabel || ''}
        </div>
      )}
    </div>
  )
}

function WaterfallBar({ label, value, type }) {
  const pct = Math.min((Math.abs(value || 0) / 5_000_000) * 100, 100)
  const color = type === 'positive' ? C.emerald : type === 'negative' ? C.coral : C.cyan
  return (
    <div style={{ marginBottom: 10 }}>
      <div style={{ display:'flex', justifyContent:'space-between', marginBottom: 4 }}>
        <span style={{ fontSize:12, color:'#9ca3af' }}>{label}</span>
        <span style={{ fontSize:13, fontWeight:700, color }}>
          {type === 'negative' ? '−' : type === 'net' ? '' : '+'}₹{Math.abs(value || 0).toLocaleString()}
        </span>
      </div>
      <div style={{ background:'#1f2937', borderRadius:4, height:8 }}>
        <div style={{ width:`${pct}%`, background:color, borderRadius:4, height:8 }} />
      </div>
    </div>
  )
}

export default function ExecutiveTab({ data, segment, setSegment, merchants }) {
  const kpi = data.kpi || {}
  const trend = data.daily_trend || []
  const successRow = (data.funnel || []).find(r => r.stage === 'Order Success') || {}
  const convDelta = Number(successRow.post_release_pct || 0) - Number(successRow.pre_release_pct || 0)

  const wf = useMemo(() => {
    const rows = merchants || []
    return {
      gross_gmv: rows.reduce((s, r) => s + (r.gross_gmv || 0), 0),
      gross_mdr: rows.reduce((s, r) => s + (r.gross_mdr_revenue || 0), 0),
      gw_cost: rows.reduce((s, r) => s + Math.abs(r.minus_gateway_cost || 0), 0),
      refund: rows.reduce((s, r) => s + Math.abs(r.minus_refund_leakage || 0), 0),
      platform_fee: rows.reduce((s, r) => s + Math.abs(r.minus_platform_fee || 0), 0),
      net: rows.reduce((s, r) => s + (r.net_take_rate_profit || 0), 0),
    }
  }, [merchants])

  const chartData = useMemo(() => (trend || []).map(r => ({
    day: String(r.day || '').slice(5),
    conv: Number(r.conv_pct || 0),
    rolling7d: Number(r.rolling_7d_conv || 0),
    p95: Number(r.p95_latency || 0),
  })), [trend])

  return (
    <div>
      <div className="slicer-wrap">
        {['All Segments', 'Enterprise', 'Mid-Market', 'SMB'].map(s => (
          <button key={s} className={`slicer-btn ${segment === s ? 'active' : ''}`} onClick={() => setSegment(s)}>{s}</button>
        ))}
      </div>
      <div className="grid-4">
        <KPICard label="Overall Conversion" value={Number(kpi.overall_conv_pct || 0).toFixed(2)} delta={convDelta} deltaLabel="pp (Post vs Pre)" color={C.cyan} icon={TrendingDown} suffix="%" />
        <KPICard label="Total GMV (60-Day)" value={Number(kpi.total_gmv_cr || 0).toFixed(2)} color={C.emerald} icon={DollarSign} prefix="₹" suffix=" Cr" />
        <KPICard label="Avg Checkout Latency" value={Number(kpi.avg_latency || 0).toFixed(2)} color={C.amber} icon={Zap} suffix="s" />
        <KPICard label="Net Take-Rate Profit" value={(wf.net / 1e5).toFixed(1)} color={C.violet} icon={TrendingUp} prefix="₹" suffix=" L" />
      </div>
      <div className="grid-2 mt-14">
        <div className="card">
          <div className="card-title">Fintech Net Take-Rate Waterfall — {segment}</div>
          <WaterfallBar label="Gross MDR Revenue" value={wf.gross_mdr} type="positive" />
          <WaterfallBar label="Gateway Processing Cost" value={wf.gw_cost} type="negative" />
          <WaterfallBar label="Refund / Chargeback Leakage" value={wf.refund} type="negative" />
          <WaterfallBar label="Monthly Platform Fee" value={wf.platform_fee} type="negative" />
          <div className="divider" />
          <WaterfallBar label="Net Take-Rate Profit" value={wf.net} type="net" />
        </div>
        <div className="card">
          <div className="card-title">Merchant Segment P&amp;L</div>
          <div className="table-wrap" style={{ maxHeight: 280 }}>
            <table className="data-table">
              <thead><tr><th>Merchant</th><th>Segment</th><th>Gross GMV</th><th>MDR Rev</th><th>Net Profit</th><th>Margin</th></tr></thead>
              <tbody>
                {(merchants || []).map(r => (
                  <tr key={r.merchant_id}>
                    <td style={{ color: C.cyan }}>{r.merchant_id}</td>
                    <td><span className={r.segment === 'Enterprise' ? 'badge-pass' : r.segment === 'Mid-Market' ? 'badge-info' : 'badge-warn'}>{r.segment}</span></td>
                    <td>₹{((r.gross_gmv || 0) / 1e5).toFixed(1)}L</td>
                    <td>₹{((r.gross_mdr_revenue || 0) / 1e4).toFixed(1)}K</td>
                    <td style={{ color: (r.net_take_rate_profit || 0) > 0 ? C.emerald : C.coral }}>₹{((r.net_take_rate_profit || 0) / 1e4).toFixed(1)}K</td>
                    <td style={{ color: C.amber }}>{Number(r.net_take_rate_margin_pct || 0).toFixed(2)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      <div className="card mt-14">
        <div className="card-title">60-Day Conversion Rate &amp; 7-Day Rolling SLA — v4.14 Release Inflection</div>
        <ResponsiveContainer width="100%" height={280}>
          <AreaChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
            <XAxis dataKey="day" stroke="#374151" tick={{ fill:'#6b7280', fontSize:10 }} interval={4} />
            <YAxis stroke="#374151" tick={{ fill:'#6b7280', fontSize:10 }} domain={[12, 23]} tickFormatter={v => `${v}%`} />
            <Tooltip contentStyle={{ background:'#111827', border:'1px solid #1f2937' }} />
            <ReferenceLine x="03-31" stroke={C.coral} strokeDasharray="4 2" label={{ value:'v4.14', fill:C.coral, fontSize:11 }} />
            <Area type="monotone" dataKey="conv" stroke={C.cyan} fill={C.cyan} fillOpacity={0.15} name="Daily Conv %" dot={false} />
            <Area type="monotone" dataKey="rolling7d" stroke={C.violet} fill={C.violet} fillOpacity={0.1} name="7-Day Rolling %" dot={false} />
            <Legend />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
