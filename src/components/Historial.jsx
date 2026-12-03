import { useEffect, useState } from "react";
import { api, urlPdf } from "../services/api";
import { descargarFichaPdf } from "../services/pdfFicha";
import { estadoLegible, fechaCorta, pesos } from "./utils/formato";

export default function Historial({ onClose }) {
  const [lista, setLista] = useState(null);
  const [busqueda, setBusqueda] = useState("");
  const [ficha, setFicha] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api("turnos/historial/lista").then(setLista).catch((e) => setError(e.message));
  }, []);

  const abrir = async (id) => {
    try { setFicha(await api(`fichas/turno/${id}`)); setError(""); } catch (e) { setError(e.message); }
  };

  const q = busqueda.trim().toLowerCase();
  const filtrados = (lista ?? []).filter((t) => `${t.nombre} ${t.apellido} ${t.auto}`.toLowerCase().includes(q));
  const titulo = ficha ? (ficha.tipo === "SERVICE" ? "Ficha de service" : "Ficha de reparación") : "Historial de entregas";

  return (
    <div className="overlay" onClick={onClose}>
      <div className="modal wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>{titulo}</h2>
          <button type="button" className="modal-close" aria-label="Cerrar" onClick={onClose}>×</button>
        </div>
        {error && <p className="err">{error}</p>}

        {ficha ? (
          <DetalleFicha ficha={ficha} onVolver={() => setFicha(null)} />
        ) : (
          <>
            <label>Buscar por cliente o auto
              <input type="search" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
            </label>
            <div className="hist">
              {lista === null && !error ? (
                <p className="muted">Cargando…</p>
              ) : filtrados.length === 0 ? (
                <p className="muted">Sin entregas para mostrar.</p>
              ) : (
                filtrados.map((t) => (
                  <button key={t.id} type="button" className="hist-fila" onClick={() => abrir(t.id)}>
                    <span><strong>{t.auto}</strong><small>{t.nombre} {t.apellido}</small></span>
                    <span className="mono">{fechaCorta(t.fecha)}</span>
                  </button>
                ))
              )}
            </div>
            <div className="modal-actions"><button className="btn dark" onClick={onClose}>Cerrar</button></div>
          </>
        )}
      </div>
    </div>
  );
}

function DetalleFicha({ ficha: f, onVolver }) {
  const pdf = urlPdf(f.turno_id);
  const proximo = [f.proximo_service_fecha && fechaCorta(f.proximo_service_fecha), f.proximo_service_km != null && `${f.proximo_service_km} km`]
    .filter(Boolean).join(" — ") || "Sin indicar";

  return (
    <div className="detalle-ficha">
      <div className="ficha-resumen">
        <div className="ficha-resumen-top">
          <strong>{f.auto}</strong>
          <span className="mono">{fechaCorta(f.fecha)}{f.km != null && ` — ${f.km} km`}</span>
        </div>
        <span>{f.nombre} {f.apellido} — {f.telefono}</span>
        <span>Motivo: {f.servicio}</span>
      </div>

      {f.detalle.map((d, i) => (
        <div key={i} className="fila"><span>{d.concepto}</span><b data-estado={d.estado}>{estadoLegible(d.estado)}</b></div>
      ))}
      {f.tipo === "SERVICE" && <p>Próximo service: {proximo}</p>}

      {f.items.length > 0 && (
        <ul className="ficha-items">
          {f.items.map((i, k) => (
            <li key={k}>
              <span>{i.clase === "TRABAJO" ? "Trabajo" : "Repuesto"} — {i.descripcion}{i.cantidad > 1 && ` x${i.cantidad}`}</span>
              <span className="mono">{pesos(i.cantidad * i.centavos)}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="ficha-total">
        <strong>Total</strong>
        <strong>{f.items.length ? pesos(f.total_centavos) : "Sin importes registrados"}</strong>
      </p>

      {f.observaciones && <p className="muted">Observaciones: {f.observaciones}</p>}
      <p className="muted">WhatsApp: {f.estado_whatsapp}</p>

      <div className="modal-actions">
        {pdf ? <a className="btn ghost" href={pdf}>Descargar PDF</a> : <button type="button" className="btn ghost" onClick={() => descargarFichaPdf(f)}>Descargar PDF</button>}
        <button type="button" className="btn ghost" onClick={onVolver}>Volver al historial</button>
      </div>
    </div>
  );
}
