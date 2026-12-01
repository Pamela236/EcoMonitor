import { Bar, BarChart, CartesianGrid, ComposedChart, LabelList, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { PuntoBebedero, PuntoHoraAire, PuntoHoraHumedad, PuntoOscurece } from "../../data/api";
import { categoriaAQI, etiquetaDia, horaDelDia } from "../../data/transform";

/** Paleta validada para fondo oscuro (validate_palette.js --mode dark): verde y azul. */
export const SERIE_1 = "#6aab30";
export const SERIE_2 = "#3d9fd6";
const TINTA = "#9fb4a5";
const REJILLA = "rgba(255,255,255,0.08)";
const ALTO = 240;

const ejes = { tick: { fill: TINTA, fontSize: 12 }, axisLine: { stroke: REJILLA }, tickLine: false } as const;
const rejilla = <CartesianGrid stroke={REJILLA} vertical={false} />;
const barraHover = { fill: "rgba(143,209,79,0.08)" };

function Globo({ active, payload, label, formatoEtiqueta, formatoValor }: {
  active?: boolean;
  payload?: { name?: string; value?: number; color?: string; dataKey?: string }[];
  label?: string | number;
  formatoEtiqueta: (l: string | number) => string;
  formatoValor: (v: number, clave?: string) => string;
}) {
  if (!active || !payload?.length || label === undefined) return null;
  return (
    <div className="globo">
      <p className="globo__titulo">{formatoEtiqueta(label)}</p>
      {payload.map((p) => (
        <p key={String(p.dataKey)} className="globo__fila">
          <span className="globo__marca" style={{ background: p.color }} aria-hidden="true" />
          {p.name}: <strong>{p.value != null ? formatoValor(p.value, String(p.dataKey)) : "—"}</strong>
        </p>
      ))}
    </div>
  );
}

const hora = (h: string | number) => `${h}:00 h`;

export function GraficaAire({ datos }: { datos: PuntoHoraAire[] }) {
  return (
    <ResponsiveContainer width="100%" height={ALTO}>
      <BarChart data={datos} margin={{ top: 12, right: 58, bottom: 4, left: -8 }} barCategoryGap={6}>
        {rejilla}
        <XAxis dataKey="hora" {...ejes} tickFormatter={(h) => `${h}h`} />
        <YAxis {...ejes} domain={[0, (max: number) => Math.max(150, Math.ceil(max / 25) * 25)]} />
        {/* Cortes de la categoría: la etiqueta va fuera del área de barras para no taparlas */}
        <ReferenceLine y={100} stroke="#e0574f" strokeDasharray="5 4" ifOverflow="extendDomain" label={{ value: "100 mala", position: "right", fill: TINTA, fontSize: 11 }} />
        <ReferenceLine y={50} stroke="#f2c14e" strokeDasharray="5 4" ifOverflow="extendDomain" label={{ value: "50 buena", position: "right", fill: TINTA, fontSize: 11 }} />
        <Tooltip
          cursor={barraHover}
          content={<Globo formatoEtiqueta={hora} formatoValor={(v) => `${Math.round(v)} AQI · ${categoriaAQI(v).nombre}`} />}
        />
        <Bar dataKey="aqi" name="Calidad del aire" fill={SERIE_1} radius={[4, 4, 0, 0]} maxBarSize={36} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function GraficaHumedad({ datos }: { datos: PuntoHoraHumedad[] }) {
  return (
    <ResponsiveContainer width="100%" height={ALTO}>
      <BarChart data={datos} margin={{ top: 12, right: 12, bottom: 4, left: -8 }} barCategoryGap={6}>
        {rejilla}
        <XAxis dataKey="hora" {...ejes} tickFormatter={(h) => `${h}h`} />
        <YAxis {...ejes} unit="%" domain={[0, (max: number) => Math.max(40, Math.ceil(max / 10) * 10)]} />
        <Tooltip cursor={barraHover} content={<Globo formatoEtiqueta={hora} formatoValor={(v) => `${v.toFixed(1)} %`} />} />
        <Bar dataKey="humedad_pct" name="Humedad del suelo" fill={SERIE_1} radius={[4, 4, 0, 0]} maxBarSize={40} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function GraficaBebedero({ datos }: { datos: PuntoBebedero[] }) {
  const pocos = datos.length <= 8;
  return (
    <ResponsiveContainer width="100%" height={ALTO}>
      {/* Un solo eje: las dos series están en vasos */}
      <ComposedChart data={datos} margin={{ top: 18, right: 16, bottom: 4, left: -8 }}>
        {rejilla}
        <XAxis dataKey="dia" {...ejes} tickFormatter={etiquetaDia} />
        <YAxis {...ejes} allowDecimals={false} />
        <Tooltip cursor={barraHover} content={<Globo formatoEtiqueta={(d) => etiquetaDia(String(d))} formatoValor={(v) => `${v} vasos`} />} />
        <Legend iconType="circle" iconSize={9} wrapperStyle={{ fontSize: 12, color: TINTA }} />
        <Bar dataKey="vasos" name="Vasos llenados en el día" fill={SERIE_1} radius={[4, 4, 0, 0]} maxBarSize={48} />
        <Line dataKey="acumulado" name="Botellas ahorradas (acumulado)" stroke={SERIE_2} strokeWidth={2} dot={{ r: 4, fill: SERIE_2, stroke: "#0b1610", strokeWidth: 2 }} activeDot={{ r: 6 }}>
          {pocos && <LabelList dataKey="acumulado" position="top" fill="#e8f1e9" fontSize={11} formatter={(v: unknown) => (v === datos[datos.length - 1]?.acumulado ? String(v) : "")} />}
        </Line>
      </ComposedChart>
    </ResponsiveContainer>
  );
}

export function GraficaOscurece({ datos }: { datos: PuntoOscurece[] }) {
  const valores = datos.map((d) => d.segundos);
  const min = Math.max(0, Math.floor((Math.min(...valores) - 3600) / 7200) * 7200);
  const max = Math.min(86400, Math.ceil((Math.max(...valores) + 3600) / 7200) * 7200);
  const ticks: number[] = [];
  for (let t = min; t <= max; t += 7200) ticks.push(t);
  return (
    <ResponsiveContainer width="100%" height={ALTO}>
      <LineChart data={datos} margin={{ top: 22, right: 22, bottom: 4, left: -2 }}>
        {rejilla}
        <XAxis dataKey="dia" {...ejes} tickFormatter={etiquetaDia} />
        <YAxis {...ejes} domain={[min, max]} ticks={ticks} tickFormatter={horaDelDia} />
        <Tooltip content={<Globo formatoEtiqueta={(d) => etiquetaDia(String(d))} formatoValor={(v) => `${horaDelDia(v)} h`} />} />
        <Line dataKey="segundos" name="Se encendió la tira LED" stroke={SERIE_1} strokeWidth={2} dot={{ r: 4, fill: SERIE_1, stroke: "#0b1610", strokeWidth: 2 }} activeDot={{ r: 6 }}>
          {datos.length <= 8 && <LabelList dataKey="segundos" position="top" fill="#e8f1e9" fontSize={11} formatter={(v: unknown) => horaDelDia(Number(v))} />}
        </Line>
      </LineChart>
    </ResponsiveContainer>
  );
}

/** Tabla simple para la vista accesible de cada gráfica. */
export function TablaDatos({ columnas, filas }: { columnas: string[]; filas: (string | number)[][] }) {
  return (
    <table className="tabla">
      <thead>
        <tr>
          {columnas.map((c) => (
            <th key={c} scope="col">
              {c}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {filas.map((f, i) => (
          <tr key={i}>
            {f.map((v, j) => (
              <td key={j}>{v}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
