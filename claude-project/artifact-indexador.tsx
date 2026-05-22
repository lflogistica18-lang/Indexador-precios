import { useState, useEffect, useCallback, useMemo } from "react";
import {
  AreaChart, Area, LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer
} from "recharts";
import {
  TrendingUp, DollarSign, Calculator, Zap, Calendar,
  Wifi, WifiOff, Loader2, TableProperties, BarChart3
} from "lucide-react";

// ── UTILS ──
const fmtCurrency = (v: number) =>
  new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(v);
const fmtPct = (v: number | null) => (v != null ? v.toFixed(2) + "%" : "—");
const truncar2 = (v: number) => Math.trunc(v * 100) / 100;

interface InflItem {
  dateObj: Date; label: string; value: number;
  isEstimated: boolean; iso: string;
}

const normalizar = (raw: number) => {
  if (raw > 20) return raw / 100;
  if (raw < 1) return raw * 100;
  return raw;
};

function calcPeriodIndex(data: InflItem[], start: string, end: string) {
  if (!data.length || !start || !end) return 0;
  const si = data.findIndex(d => d.iso === start);
  const ei = data.findIndex(d => d.iso === end);
  if (si === -1 || ei === -1 || si > ei) return 0;
  return data.slice(si, ei + 1).reduce((a, d) => a * (1 + d.value / 100), 1) - 1;
}

export default function CalculadoraIPC() {
  const [inflData, setInflData] = useState<InflItem[]>([]);
  const [startMonth, setStartMonth] = useState("");
  const [endMonth, setEndMonth] = useState("");
  const [importe, setImporte] = useState("");
  const [usdBlue, setUsdBlue] = useState("--");
  const [usdOficial, setUsdOficial] = useState("--");
  const [apiStatus, setApiStatus] = useState<"loading"|"ok"|"error">("loading");
  const [chartRange, setChartRange] = useState(12);
  const [showInteranual, setShowInteranual] = useState(false);

  // ── FETCH INFLACIÓN ──
  const fetchInflation = useCallback(async () => {
    setApiStatus("loading");
    try {
      const res = await fetch(
        "https://apis.datos.gob.ar/series/api/series/?ids=145.3_INGNACUAL_DICI_M_38&limit=5000&format=json"
      );
      if (!res.ok) throw new Error("HTTP " + res.status);
      const json = await res.json();
      if (!json.data?.length) throw new Error("Sin datos");

      let parsed: InflItem[] = json.data
        .map((item: any) => {
          const d = new Date(item[0] + "T12:00:00");
          const raw = item[1];
          if (raw === null || raw === undefined) return null;
          return {
            dateObj: d,
            label: d.toLocaleDateString("es-ES", { month: "short", year: "numeric" }),
            value: truncar2(normalizar(raw)),
            isEstimated: false,
            iso: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
          };
        })
        .filter((d: any) => d !== null && d.dateObj.getFullYear() >= 2022)
        .sort((a: any, b: any) => a.dateObj - b.dateObj);

      if (parsed.length > 0) {
        const u = parsed[parsed.length - 1];
        const nd = new Date(u.dateObj.getFullYear(), u.dateObj.getMonth() + 1, 1);
        parsed.push({
          dateObj: nd,
          label: nd.toLocaleDateString("es-ES", { month: "short", year: "numeric" }),
          value: u.value, isEstimated: true,
          iso: `${nd.getFullYear()}-${String(nd.getMonth() + 1).padStart(2, "0")}`
        });
      }
      setInflData(parsed);
      setApiStatus("ok");
      const L = parsed.length;
      if (L > 0) {
        setEndMonth(parsed[L - 1].iso);
        setStartMonth(parsed[Math.max(0, L - 3)].iso);
      }
    } catch {
      setApiStatus("error");
      const today = new Date();
      const mock: InflItem[] = [];
      for (let i = 27; i >= 0; i--) {
        const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
        mock.push({
          dateObj: d,
          value: truncar2(Math.max(2.5, Math.sin(i * 0.6) * 4 + 8 + Math.random() * 3)),
          isEstimated: false,
          label: d.toLocaleDateString("es-ES", { month: "short", year: "numeric" }),
          iso: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
        });
      }
      const u = mock[mock.length - 1];
      const nd = new Date(u.dateObj.getFullYear(), u.dateObj.getMonth() + 1, 1);
      mock.push({
        dateObj: nd, label: nd.toLocaleDateString("es-ES", { month: "short", year: "numeric" }),
        value: u.value, isEstimated: true,
        iso: `${nd.getFullYear()}-${String(nd.getMonth() + 1).padStart(2, "0")}`
      });
      mock.sort((a, b) => a.dateObj.getTime() - b.dateObj.getTime());
      setInflData(mock);
      const L = mock.length;
      setEndMonth(mock[L - 1].iso);
      setStartMonth(mock[Math.max(0, L - 3)].iso);
    }
  }, []);

  const fetchDollar = useCallback(async () => {
    try {
      const [rb, ro] = await Promise.all([
        fetch("https://dolarapi.com/v1/dolares/blue"),
        fetch("https://dolarapi.com/v1/dolares/oficial")
      ]);
      const blue = await rb.json();
      const oficial = await ro.json();
      setUsdBlue(fmtCurrency(blue.venta));
      setUsdOficial(fmtCurrency(oficial.venta));
    } catch {
      setUsdBlue("N/D");
      setUsdOficial("N/D");
    }
  }, []);

  useEffect(() => { fetchInflation(); fetchDollar(); }, [fetchInflation, fetchDollar]);

  // ── CÁLCULOS ──
  const periodPct = calcPeriodIndex(inflData, startMonth, endMonth) * 100;
  const importeVal = parseFloat(importe) || 0;
  const resultado = importeVal > 0 && periodPct !== 0 ? importeVal * (1 + periodPct / 100) : 0;

  const annualAcc = useMemo(() => {
    const l12 = inflData.filter(d => d.value !== null).slice(-12);
    return l12.length > 0 ? (l12.reduce((a, d) => a * (1 + d.value / 100), 1) - 1) * 100 : 0;
  }, [inflData]);

  // Chart
  const chartSlice = useMemo(() => {
    const src = inflData.filter(d => d.value !== null);
    return chartRange === 0 ? src : src.slice(-chartRange);
  }, [inflData, chartRange]);

  const chartData = useMemo(() => {
    const all = inflData.filter(d => d.value !== null);
    return chartSlice.map(d => {
      const prev = showInteranual
        ? all.find(x => x.dateObj.getFullYear() === d.dateObj.getFullYear() - 1 && x.dateObj.getMonth() === d.dateObj.getMonth())
        : null;
      return { name: d.label, value: d.value, prev: prev?.value ?? null };
    });
  }, [chartSlice, inflData, showInteranual]);

  const chartAcc = useMemo(() =>
    chartSlice.length > 0
      ? (chartSlice.reduce((a, d) => a * (1 + d.value / 100), 1) - 1) * 100
      : 0
  , [chartSlice]);

  const maxVal = Math.max(...chartData.map(d => d.value));
  const minVal = Math.min(...chartData.map(d => d.value));

  const startLabel = inflData.find(d => d.iso === startMonth)?.label || "";
  const endLabel = inflData.find(d => d.iso === endMonth)?.label || "";

  // ── ESTILOS ──
  const card = "bg-white rounded-[14px] border border-[#B2DFDB] shadow-[0_1px_8px_rgba(0,77,64,0.07)]";
  const inputStyle = "w-full border-2 border-[#B2DFDB] rounded-[10px] px-4 py-2.5 text-[#004D40] text-lg font-medium bg-white outline-none focus:border-[#009688] transition-colors";
  const selectStyle = "w-full border-2 border-[#B2DFDB] rounded-[10px] px-3 py-2 text-sm text-[#004D40] bg-white outline-none focus:border-[#009688] transition-colors";

  return (
    <div style={{ background: "#f0f7f6", fontFamily: "system-ui, -apple-system, sans-serif" }}
      className="min-h-screen text-[#004D40] p-4 md:p-6">
      <div className="max-w-5xl mx-auto space-y-5">

        {/* ── HEADER ── */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-[#009688] flex items-center justify-center flex-shrink-0">
              <TrendingUp className="text-white" size={20} />
            </div>
            <div>
              <h1 className="text-xl font-bold text-[#004D40]">Calculadora IPC</h1>
              <p className="text-xs text-[#009688]">Argentina · INDEC</p>
            </div>
          </div>
          <div className={`${card} px-4 py-2 flex items-center gap-3`}>
            <DollarSign className="text-[#26A69A]" size={16} />
            <div className="flex items-center gap-4">
              <div className="text-center">
                <p className="text-[10px] text-[#26A69A] uppercase font-bold leading-none">Blue</p>
                <p className="text-sm font-extrabold text-[#004D40]">{usdBlue}</p>
              </div>
              <div className="w-px h-6 bg-[#B2DFDB]" />
              <div className="text-center">
                <p className="text-[10px] text-[#26A69A] uppercase font-bold leading-none">Oficial</p>
                <p className="text-sm font-bold text-[#00796B]">{usdOficial}</p>
              </div>
            </div>
          </div>
        </header>

        {/* ── CALCULADORA ── */}
        <div className={`${card} p-5`}>
          <h2 className="text-sm font-bold text-[#00796B] mb-4 flex items-center gap-2">
            <Calculator size={16} className="text-[#009688]" />
            Calculadora de Ajuste
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
            <div>
              <label className="text-xs font-bold text-[#009688] uppercase tracking-wider block mb-1.5">Importe</label>
              <input type="number" value={importe} onChange={e => setImporte(e.target.value)}
                placeholder="$ 0.00" step="0.01" min="0" className={inputStyle} />
            </div>
            <div>
              <label className="text-xs font-bold text-[#009688] uppercase tracking-wider block mb-1.5">Desde</label>
              <select value={startMonth} onChange={e => setStartMonth(e.target.value)} className={selectStyle}>
                {inflData.map(d => <option key={d.iso} value={d.iso}>{d.label}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-[#009688] uppercase tracking-wider block mb-1.5">Hasta</label>
              <select value={endMonth} onChange={e => setEndMonth(e.target.value)} className={selectStyle}>
                {inflData.map(d => <option key={d.iso} value={d.iso}>{d.label}</option>)}
              </select>
            </div>
          </div>

          {/* Resultado */}
          <div className="mt-5 p-4 rounded-2xl bg-[#E0F2F1] border border-[#B2DFDB] flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs text-[#009688] font-bold uppercase tracking-wider mb-0.5">Resultado</p>
              <p className="text-4xl font-extrabold text-[#004D40]">
                {resultado > 0 ? fmtCurrency(resultado) : "—"}
              </p>
              <p className="text-xs text-[#80CBC4] mt-1">
                {resultado > 0
                  ? `${startLabel} → ${endLabel} · +${fmtCurrency(resultado - importeVal)}`
                  : "Ingresá un importe y seleccioná el período"}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-[#80CBC4] uppercase font-bold tracking-wider mb-0.5">Ajuste del período</p>
              <p className="text-2xl font-extrabold text-[#00796B]">{fmtPct(periodPct)}</p>
              <p className="text-xs text-[#B2DFDB] mt-0.5">Capitalización compuesta</p>
            </div>
          </div>
        </div>

        {/* ── KPIs ── */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className={`${card} p-4 transition-transform hover:-translate-y-0.5 hover:shadow-[0_4px_16px_rgba(0,150,136,0.15)]`}>
            <div className="flex items-start justify-between mb-2">
              <p className="text-xs font-bold text-[#26A69A] uppercase tracking-wider">Acum. Anual</p>
              <span className="h-7 w-7 rounded-lg bg-[#E0F2F1] flex items-center justify-center">
                <Calendar size={14} className="text-[#009688]" />
              </span>
            </div>
            <p className="text-3xl font-extrabold text-[#004D40]">{fmtPct(annualAcc)}</p>
            <p className="text-xs text-[#80CBC4] mt-0.5">Últimos 12 meses</p>
          </div>

          <div className="rounded-[14px] p-4 text-white transition-transform hover:-translate-y-0.5"
            style={{ background: "linear-gradient(135deg, #009688, #00695C)" }}>
            <div className="flex items-start justify-between mb-2">
              <p className="text-xs font-bold text-white/60 uppercase tracking-wider">Ajuste Período</p>
              <span className="h-7 w-7 rounded-lg bg-white/15 flex items-center justify-center">
                <Zap size={14} className="text-[#64FFDA]" />
              </span>
            </div>
            <p className="text-3xl font-extrabold text-white">{fmtPct(periodPct)}</p>
            <p className="text-xs text-white/50 mt-0.5">Período seleccionado</p>
          </div>

          <div className={`${card} p-4 transition-transform hover:-translate-y-0.5 hover:shadow-[0_4px_16px_rgba(0,150,136,0.15)]`}>
            <div className="flex items-start justify-between mb-2">
              <p className="text-xs font-bold text-[#26A69A] uppercase tracking-wider">Fuente INDEC</p>
              <span className={`h-2.5 w-2.5 rounded-full mt-1 ${
                apiStatus === "ok" ? "bg-[#26A69A]" : apiStatus === "error" ? "bg-red-400" : "bg-yellow-400"
              }`} />
            </div>
            <div className="flex items-center gap-2 mt-1">
              {apiStatus === "loading" && <Loader2 size={20} className="text-yellow-400 animate-spin" />}
              {apiStatus === "ok" && <Wifi size={20} className="text-[#009688]" />}
              {apiStatus === "error" && <WifiOff size={20} className="text-red-400" />}
              <div>
                <p className="text-sm font-bold text-[#004D40]">
                  {apiStatus === "loading" ? "Conectando..." : apiStatus === "ok" ? "Oficial INDEC" : "Sin conexión"}
                </p>
                <p className="text-xs text-[#80CBC4]">datos.gob.ar</p>
              </div>
            </div>
          </div>
        </div>

        {/* ── HISTORIAL + GRÁFICO ── */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">

          {/* Historial */}
          <div className={`xl:col-span-1 ${card} p-5`}>
            <h3 className="text-sm font-bold text-[#00796B] mb-3 flex items-center gap-2">
              <TableProperties size={14} className="text-[#009688]" />
              Historial Semestral
            </h3>
            <div className="rounded-xl overflow-hidden border border-[#E0F2F1]">
              <table className="w-full text-left">
                <thead className="bg-[#E0F2F1]">
                  <tr>
                    <th className="text-[10px] font-bold uppercase tracking-wider text-[#26A69A] px-3 py-2">Mes</th>
                    <th className="text-[10px] font-bold uppercase tracking-wider text-[#26A69A] px-3 py-2 text-right">IPC%</th>
                    <th className="text-[10px] font-bold uppercase tracking-wider text-[#26A69A] px-3 py-2 text-center">Tipo</th>
                  </tr>
                </thead>
                <tbody>
                  {[...inflData].filter(d => d.value !== null).slice(-7).reverse().map((d, i) => (
                    <tr key={d.iso} className="hover:bg-[#E0F2F1]/50 transition-colors">
                      <td className="px-3 py-2 text-sm capitalize text-[#004D40] border-t border-[#E0F2F1]">{d.label}</td>
                      <td className={`px-3 py-2 text-sm text-right font-mono font-bold border-t border-[#E0F2F1] ${d.value > 10 ? "text-red-500" : "text-[#00796B]"}`}>
                        {d.value.toFixed(2)}%
                      </td>
                      <td className="px-3 py-2 text-center border-t border-[#E0F2F1]">
                        <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${
                          d.isEstimated
                            ? "bg-[#fefce8] text-[#854d0e]"
                            : "bg-[#d1fae5] text-[#065f46]"
                        }`}>
                          {d.isEstimated && i === 0 ? "Proy." : d.isEstimated ? "Est." : "Oficial"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Gráfico */}
          <div className={`xl:col-span-2 ${card} p-5`}>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
              <div className="flex items-center gap-3">
                <h3 className="text-sm font-bold text-[#00796B] flex items-center gap-2">
                  <BarChart3 size={14} className="text-[#009688]" />
                  Tendencia Inflación Mensual
                </h3>
                <div className="flex items-center gap-2 bg-[#E0F2F1] border border-[#B2DFDB] rounded-xl px-3 py-1">
                  <span className="text-xs text-[#009688] font-semibold uppercase tracking-wide">Acumulado:</span>
                  <span className="text-base font-extrabold text-[#00796B]">{fmtPct(chartAcc)}</span>
                  <span className="text-xs text-[#80CBC4]">
                    ({chartRange === 0 ? "todo" : `${chartRange} meses`} · compuesto)
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <select value={chartRange} onChange={e => setChartRange(Number(e.target.value))}
                  className="text-xs border border-[#B2DFDB] rounded-lg px-2 py-1 text-[#00796B] outline-none bg-[#E0F2F1] focus:border-[#009688]">
                  <option value={6}>6 meses</option>
                  <option value={12}>12 meses</option>
                  <option value={24}>24 meses</option>
                  <option value={0}>Todo</option>
                </select>
                <label className="flex items-center gap-1.5 text-xs text-[#009688] cursor-pointer select-none">
                  <input type="checkbox" checked={showInteranual} onChange={e => setShowInteranual(e.target.checked)}
                    className="accent-[#009688] rounded" />
                  Interanual
                </label>
              </div>
            </div>
            <ResponsiveContainer width="100%" height={160}>
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="tealG" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#009688" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#009688" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E0F2F1" />
                <XAxis dataKey="name" tick={{ fill: "#80CBC4", fontSize: 9 }} />
                <YAxis tick={{ fill: "#80CBC4", fontSize: 9 }} tickFormatter={v => v + "%"} />
                <Tooltip
                  contentStyle={{ background: "#fff", border: "1px solid #B2DFDB", borderRadius: 8, color: "#004D40" }}
                  formatter={(v: number, name: string) => [v?.toFixed(2) + "%", name === "value" ? "IPC mensual" : "Año anterior"]} />
                <Area type="monotone" dataKey="value" stroke="#009688" strokeWidth={2.5} fill="url(#tealG)"
                  dot={(props: any) => {
                    const { cx, cy, payload } = props;
                    const isMax = payload.value === maxVal;
                    const isMin = payload.value === minVal;
                    if (!isMax && !isMin) return <circle cx={cx} cy={cy} r={3} fill="#009688" />;
                    return (
                      <g>
                        <circle cx={cx} cy={cy} r={6} fill={isMax ? "#00796B" : "#4DB6AC"} />
                        <text x={cx} y={isMax ? cy - 10 : cy + 18} textAnchor="middle"
                          fill={isMax ? "#00695C" : "#26A69A"} fontSize={10} fontWeight="bold">
                          {payload.value}%
                        </text>
                      </g>
                    );
                  }}
                />
                {showInteranual && (
                  <Line type="monotone" dataKey="prev" stroke="#80CBC4" strokeWidth={1.5}
                    strokeDasharray="5 4" dot={{ r: 2, fill: "#80CBC4" }} connectNulls={false} />
                )}
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

      </div>
    </div>
  );
}
