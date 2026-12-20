import { describe, expect, it } from "vitest";
import type { Alerta } from "@/dominio/alertas";
import { horaBogota } from "./hoy";
import { armarNotificacion, claveVapid, entradaPush, esHoraDeAviso, validarSuscripcion } from "./push";
import { calcularAlertas } from "@/dominio/alertas";

describe("validarSuscripcion", () => {
  const buena = { endpoint: "https://fcm.googleapis.com/fcm/send/abc", keys: { p256dh: "BNc", auth: "tBH" } };

  it("acepta la suscripción del navegador y guarda solo lo necesario", () => {
    expect(validarSuscripcion({ ...buena, expirationTime: null })).toEqual({
      ok: true,
      datos: { endpoint: buena.endpoint, p256dh: "BNc", auth: "tBH" },
    });
  });

  it("rechaza sin llaves, sin endpoint o con endpoint que no es https", () => {
    expect(validarSuscripcion({ endpoint: buena.endpoint }).ok).toBe(false);
    expect(validarSuscripcion({ keys: buena.keys }).ok).toBe(false);
    expect(validarSuscripcion({ ...buena, endpoint: "http://x.com" }).ok).toBe(false);
    expect(validarSuscripcion(null).ok).toBe(false);
  });
});

describe("esHoraDeAviso", () => {
  it("compara solo la hora", () => {
    expect(esHoraDeAviso("07:00:00", 7)).toBe(true);
    expect(esHoraDeAviso("07:30:00", 7)).toBe(true);
    expect(esHoraDeAviso("07:00:00", 8)).toBe(false);
  });
});

describe("horaBogota", () => {
  it("Colombia va 5 horas detrás de UTC", () => {
    expect(horaBogota(new Date("2026-12-10T12:00:00Z"))).toBe(7);
    expect(horaBogota(new Date("2026-12-10T04:00:00Z"))).toBe(23);
    expect(horaBogota(new Date("2026-12-10T05:00:00Z"))).toBe(0);
  });
});

describe("armarNotificacion", () => {
  const deuda: Alerta = { tipo: "deuda", id: "c1", titulo: "Cuenta 12 · Acme", detalle: "Vencida hace 4 días, saldo $ 1.000.000" };
  const papel: Alerta = { tipo: "papel", id: "p1", titulo: "SOAT · ABC123", detalle: "Vence en 10 días" };

  it("sin alertas no hay notificación", () => {
    expect(armarNotificacion([])).toBeNull();
  });

  it("un mantenimiento solo abre Inicio, donde están sus avisos", () => {
    const m: Alerta = { tipo: "mantenimiento", id: "m1", titulo: "Aceite · ABC123", detalle: "pasado 1000 km" };
    expect(armarNotificacion([m])!.url).toBe("/");
  });

  it("una sola alerta: su título y detalle, y abre la pantalla de su tipo", () => {
    expect(armarNotificacion([deuda])).toEqual({ titulo: deuda.titulo, cuerpo: deuda.detalle, url: "/cobros" });
    expect(armarNotificacion([papel])!.url).toBe("/vencimientos");
  });

  it("varias: cuenta cuántas, lista hasta 4 y abre Inicio si son de tipos distintos", () => {
    const n = armarNotificacion([deuda, papel, deuda, papel, deuda, papel])!;
    expect(n.titulo).toBe("6 avisos");
    expect(n.url).toBe("/");
    expect(n.cuerpo.split("\n")).toEqual([
      "Cuenta 12 · Acme: Vencida hace 4 días, saldo $ 1.000.000",
      "SOAT · ABC123: Vence en 10 días",
      "Cuenta 12 · Acme: Vencida hace 4 días, saldo $ 1.000.000",
      "SOAT · ABC123: Vence en 10 días",
      "y 2 más",
    ]);
  });
});

describe("claveVapid", () => {
  it("convierte base64url (sin relleno, con - y _) a bytes", () => {
    expect(Array.from(claveVapid("-_8"))).toEqual([0xfb, 0xff]);
    expect(Array.from(claveVapid("AQID"))).toEqual([1, 2, 3]);
  });
});

describe("entradaPush", () => {
  const saldos = [{ id: "c1", saldo: 800_000, vence: "2026-12-01" }];
  const cuentas = [{ id: "c1", numero: "12", ultimo_aviso_en: null, tramos: [{ viajes: { clientes: { nombre: "Acme" } } }] }];
  const papeles = [
    { id: "p1", tipo: "soat", vence: "2026-12-20", ultimo_aviso_en: "2026-12-08", camiones: { placa: "ABC123" }, conductores: null },
    { id: "p2", tipo: "licencia", vence: "2026-12-15", ultimo_aviso_en: null, camiones: null, conductores: { nombre: "Luis" } },
  ];

  it("arma títulos con número y cliente, y pasa el último aviso", () => {
    const e = entradaPush(saldos, cuentas, papeles, []);
    expect(e.cuentas).toEqual([{ id: "c1", titulo: "Cuenta 12 · Acme", saldo: 800_000, vence: "2026-12-01", ultimoAviso: null }]);
    expect(e.papeles.map((p) => [p.id, p.titulo, p.ultimoAviso])).toEqual([
      ["p1", "SOAT · ABC123", "2026-12-08"],
      ["p2", "Licencia · Luis", null],
    ]);
  });

  it("con calcularAlertas: el papel avisado hace 2 días espera; la cuenta y la licencia avisan", () => {
    const alertas = calcularAlertas(entradaPush(saldos, cuentas, papeles, []), "2026-12-10");
    expect(alertas.map((a) => [a.tipo, a.id])).toEqual([["deuda", "c1"], ["papel", "p2"]]);
  });

  it("sin datos no hay nada que avisar", () => {
    expect(entradaPush(null, null, null, null)).toEqual({ cuentas: [], papeles: [], camiones: [], mantenimientos: [] });
  });

  it("mantenimientos: título con la placa, km del camión y último aviso", () => {
    const mantenimientos = [
      {
        id: "m1",
        descripcion: "Cambio de aceite",
        cada_km: 10000,
        cada_dias: null,
        ultimo_km: 100000,
        ultima_fecha: "2026-09-01",
        ultimo_aviso_en: "2026-12-01",
        camiones: { placa: "ABC123", km_actual: 111000 },
      },
    ];
    const e = entradaPush([], [], [], mantenimientos);
    expect(e.mantenimientos).toEqual([
      {
        id: "m1",
        titulo: "Cambio de aceite · ABC123",
        programado: { cadaKm: 10000, cadaDias: null, ultimoKm: 100000, ultimaFecha: "2026-09-01" },
        kmActual: 111000,
        ultimoAviso: "2026-12-01",
      },
    ]);
    expect(calcularAlertas(e, "2026-12-10").map((a) => [a.tipo, a.id])).toEqual([["mantenimiento", "m1"]]);
  });
});
