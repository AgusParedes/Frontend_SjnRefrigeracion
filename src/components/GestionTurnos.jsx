import { useCallback, useEffect, useRef, useState } from "react";
import Encabezado from "./Encabezado";
import Calendario from "./Calendario";
import PanelDia from "./PanelDia";
import FormTurno from "./FormTurno";
import Historial from "./Historial";
import ModalEntrega from "./ModalEntrega";
import { api, urlPdf } from "../services/api";
import { descargarFichaPdf } from "../services/pdfFicha";
import { HOY, addDays, fromKey, toKey } from "./utils/fechas";

export default function GestionTurnos({ usuario, onLogout }) {
  const [seleccionado, setSeleccionado] = useState(HOY);
  const [conteos, setConteos] = useState({}); // { "YYYY-MM-DD": cantidad } del mes visible
  const [turnos, setTurnos] = useState([]); // turnos del día seleccionado
  const [activosHoy, setActivosHoy] = useState(null);
  const [aviso, setAviso] = useState(null); // { texto, error?, pdfId? }
  const [modal, setModal] = useState(null); // { tipo: "nuevo" | "editar" | "entrega" | "historial", ... }
  const revision = useRef(0);

  const falla = (e) => setAviso({ texto: e.message, error: true });

  const cargar = useCallback(async (dia) => {
    const version = ++revision.current;
    try {
      const [cal, lista] = await Promise.all([api(`turnos/calendario?mes=${dia.slice(0, 7)}`), api(`turnos/dia/${dia}`)]);
      if (version !== revision.current) return; // llegó una respuesta vieja
      const mapa = Object.fromEntries(cal.map((c) => [c.fecha, c.cantidad]));
      setConteos(mapa);
      setTurnos(lista);
      if (dia.slice(0, 7) === HOY.slice(0, 7)) setActivosHoy(mapa[HOY] ?? 0);
    } catch (e) {
      setAviso({ texto: e.message, error: true });
    }
  }, []);

  useEffect(() => { cargar(seleccionado); }, [seleccionado, cargar]);

  /* ── Navegación ── */
  const irA = (dia) => (dia === seleccionado ? cargar(dia) : setSeleccionado(dia));
  const moverDia = (n) => irA(toKey(addDays(fromKey(seleccionado), n)));
  const cambiarMes = (delta) => {
    const d = fromKey(seleccionado);
    d.setDate(1);
    d.setMonth(d.getMonth() + delta);
    irA(toKey(d));
  };

  /* ── Acciones ── */
  const abrirEdicion = async (id) => {
    try { setModal({ tipo: "editar", turno: (await api(`turnos/${id}/entrega`)).turno }); } catch (e) { falla(e); }
  };
  const abrirEntrega = async (id) => {
    try { setModal({ tipo: "entrega", datos: await api(`turnos/${id}/entrega`) }); } catch (e) { falla(e); }
  };
  const cancelar = async (id) => {
    if (!window.confirm("¿Cancelar este turno?")) return;
    try {
      await api(`turnos/${id}`, "DELETE");
      setAviso({ texto: "Turno cancelado." });
      cargar(seleccionado);
    } catch (e) { falla(e); }
  };
  // Los formularios muestran ellos mismos el error si estas funciones fallan
  const guardarTurno = async (datos, id) => {
    await api(id ? `turnos/${id}` : "turnos", id ? "PUT" : "POST", datos);
    setModal(null);
    setAviso({ texto: "Turno guardado." });
    irA(datos.fecha);
  };
  const entregar = async (id, ficha) => {
    await api(`turnos/${id}/entregar`, "POST", ficha);
    const fichaGuardada = await api(`fichas/turno/${id}`);
    descargarFichaPdf(fichaGuardada);
    setModal(null);
    setAviso({ texto: "Ficha archivada y PDF descargado.", pdfId: null });
    cargar(seleccionado);
  };

  return (
    <div className="gt">
      <Encabezado usuario={usuario} onLogout={onLogout} hoyActivos={activosHoy} onHistorial={() => setModal({ tipo: "historial" })} onNuevo={() => setModal({ tipo: "nuevo" })} />

      {aviso && (
        <div className={`aviso ${aviso.error ? "error" : ""}`} role="status">
          <span>
            {aviso.texto}
            {aviso.pdfId && urlPdf(aviso.pdfId) && <> <a href={urlPdf(aviso.pdfId)}>Descargar PDF</a></>}
          </span>
          <button type="button" aria-label="Cerrar aviso" onClick={() => setAviso(null)}>×</button>
        </div>
      )}

      <main className="gt-main">
        <Calendario
          seleccionado={seleccionado} conteos={conteos}
          onCambiarMes={cambiarMes} onHoy={() => irA(HOY)} onSeleccionar={irA}
        />
        <PanelDia
          fecha={seleccionado} turnos={turnos} onNuevo={() => setModal({ tipo: "nuevo" })} onMover={moverDia}
          onEditar={abrirEdicion} onCancelar={cancelar} onEntregar={abrirEntrega}
        />
      </main>

      <footer className="gt-foot">
        <span>© {new Date().getFullYear()} AutoTurnos Taller Mecánico • Sistema de Operaciones y Bahías</span>
      </footer>

      {(modal?.tipo === "nuevo" || modal?.tipo === "editar") && (
        <FormTurno turno={modal.turno} fechaInicial={seleccionado} onClose={() => setModal(null)} onSave={guardarTurno} />
      )}
      {modal?.tipo === "entrega" && (
        <ModalEntrega datos={modal.datos} onClose={() => setModal(null)} onGuardar={(ficha) => entregar(modal.datos.turno.id, ficha)} />
      )}
      {modal?.tipo === "historial" && <Historial onClose={() => setModal(null)} />}
    </div>
  );
}
