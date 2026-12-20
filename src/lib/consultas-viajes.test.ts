import { describe, expect, it } from "vitest";
import { datosDeCuenta, documentoDe, filtrosViajes, motivoBloqueo, motivosBloqueo, plantillaDeViaje, resumirViaje, saldoCliente, textoBusqueda } from "./consultas-viajes";

type Pago = { monto: number; retefuente: number; ica: number; tipo: string };

const sinDatos = { quien: "Pedro", nit: "1", direccion: "", telefono: "", banco: "", tipoCuenta: "Ahorros", numero: "" };
const tramo = (sentido: string, monto: number, anticipo: number, extra: Pago[] = [], estado = "por_pagar") => ({
  id: "t-" + sentido,
  sentido,
  manifiesto: "M-" + sentido,
  origen: "Bogotá",
  destino: "Cali",
  monto,
  comision_monto: monto * 0.24,
  comision_estado: estado,
  cuentas_cobro: {
    id: "c-" + sentido,
    documento: null,
    emitida: false,
    fecha_emision: null,
    vence: null,
    pagos: [...(anticipo ? [{ monto: anticipo, retefuente: 0, ica: 0, tipo: "anticipo" }] : []), ...extra],
  },
});
const viaje = (tramos: ReturnType<typeof tramo>[]) =>
  resumirViaje({
    id: "v1",
    fecha: "2026-11-20",
    tipo: "ida_regreso",
    condicion_pago: "anticipo_saldo_finalizar",
    clientes: { nombre: "ANDINA", contacto: null, plazo_dias: 30 },
    camiones: { placa: "ABC123" },
    conductores: { nombre: "Luis" },
    tramos,
  });

describe("comisión según su estado", () => {
  it("solo la descontada del anticipo cuenta para la rendición; la por pagar se avisa aparte", () => {
    const v = viaje([tramo("ida", 1_000_000, 0, [], "descontada"), tramo("regreso", 800_000, 0, [], "por_pagar")]);
    expect(v).toMatchObject({ comision: 432_000, comisionDescontada: 240_000, comisionPorPagar: 192_000 });
  });
  it("una comisión pagada aparte no es ni descontada ni por pagar", () => {
    const v = viaje([tramo("ida", 1_000_000, 0, [], "pagada")]);
    expect(v).toMatchObject({ comision: 240_000, comisionDescontada: 0, comisionPorPagar: 0 });
  });
});

describe("documentoDe con pagos ya recibidos", () => {
  // Ida: 1.000.000 con anticipo de 200.000 y un abono de 500.000 (retefuente 10.000 e ICA 4.140).
  const abono = { monto: 500_000, retefuente: 10_000, ica: 4_140, tipo: "abono" };

  it("tiene en cuenta abonos y retenciones en el valor a cobrar, sin ponerlos en el documento", () => {
    const d = documentoDe(viaje([tramo("ida", 1_000_000, 200_000, [abono]), tramo("regreso", 800_000, 0)]), sinDatos);
    expect(d).toMatchObject({ total: 1_800_000, anticipo: 200_000, aCobrar: 1_085_860 });
    expect(d).not.toHaveProperty("abonos");
    expect(d).not.toHaveProperty("retenciones");
    expect(d.tramos[0]).toEqual(expect.not.objectContaining({ abonos: expect.anything() }));
  });
  it("si un tramo ya está pagado, solo se cobra el otro", () => {
    const pagado = { monto: 1_000_000, retefuente: 0, ica: 0, tipo: "saldo" };
    const d = documentoDe(viaje([tramo("ida", 1_000_000, 0, [pagado]), tramo("regreso", 800_000, 0)]), sinDatos);
    expect(d.aCobrar).toBe(800_000);
  });
  it("sin pagos el valor a cobrar es el total", () => {
    expect(documentoDe(viaje([tramo("ida", 1_000_000, 0)]), sinDatos).aCobrar).toBe(1_000_000);
  });
});

describe("documentoDe", () => {
  const v = viaje([tramo("regreso", 800_000, 100_000), tramo("ida", 1_000_000, 200_000)]);
  const d = documentoDe(v, sinDatos);

  it("ordena ida primero y suma total, anticipo y valor a cobrar", () => {
    expect(d.tramos.map((t) => t.sentido)).toEqual(["ida", "regreso"]);
    expect(d).toMatchObject({ total: 1_800_000, anticipo: 300_000, aCobrar: 1_500_000 });
  });
  it("lleva cliente, servicio y datos de quien cobra", () => {
    expect(d).toMatchObject({ cliente: { nombre: "ANDINA" }, fechaServicio: "2026-11-20", placa: "ABC123" });
    expect(d.datos.quien).toBe("Pedro");
  });
  it("antes de emitir no trae fechas de emisión", () => {
    expect(d).toMatchObject({ emision: null, vence: null });
  });
});

describe("motivoBloqueo", () => {
  const abono = { monto: 1, retefuente: 0, ica: 0, tipo: "abono" };

  it("sin emitir, con solo anticipo y comisión por pagar, se puede cambiar", () => {
    expect(motivoBloqueo(viaje([tramo("ida", 1_000_000, 200_000)]))).toBeNull();
  });
  it("con la cuenta emitida no se puede", () => {
    const t = tramo("ida", 1_000_000, 0, [abono], "pagada");
    t.cuentas_cobro.emitida = true;
    expect(motivoBloqueo(viaje([t]))).toBe("La cuenta de cobro ya está emitida: el viaje no se puede cambiar");
  });
  it("con abonos no se puede", () => {
    expect(motivoBloqueo(viaje([tramo("ida", 1_000_000, 0, [abono])]))).toBe(
      "El viaje tiene abonos registrados: bórralos primero",
    );
  });
  it("con comisión descontada o pagada no se puede", () => {
    expect(motivoBloqueo(viaje([tramo("ida", 1_000_000, 0, [], "descontada")]))).toBe(
      "La comisión ya está descontada o pagada: vuélvela a «por pagar» primero",
    );
  });
});

describe("pantallas de viajes y clientes", () => {
  // Viaje de ida de `monto`, con la cuenta emitida (vence en `vence`) o sin emitir, y lo ya pagado.
  const viajeDe = (monto: number, vence: string | null, pagado = 0) => {
    const t = tramo("ida", monto, 0, pagado ? [{ monto: pagado, retefuente: 0, ica: 0, tipo: "abono" }] : []);
    t.cuentas_cobro.emitida = vence !== null;
    (t.cuentas_cobro as { vence: string | null }).vence = vence;
    return resumirViaje({
      id: "v",
      camion_id: "cam1",
      conductor_id: "con1",
      fecha: "2026-11-20",
      tipo: "ida",
      condicion_pago: "a_plazo",
      clientes: { nombre: "ANDINA", contacto: null, plazo_dias: 30 },
      camiones: { placa: "ABC123" },
      conductores: { nombre: "Luis" },
      tramos: [t],
    });
  };

  describe("filtrosViajes", () => {
    const CAMION = "0f8fad5b-d9cb-469f-a165-70867728950e";
    it("deja pasar un camión y un mes válidos", () => {
      expect(filtrosViajes(CAMION, "2026-12")).toEqual({ camion: CAMION, mes: "2026-12" });
    });
    it("ignora lo que no es un id de camión ni un mes (la URL la escribe cualquiera)", () => {
      expect(filtrosViajes("x,y", "2026-13")).toEqual({ camion: "", mes: "" });
      expect(filtrosViajes(undefined, "diciembre")).toEqual({ camion: "", mes: "" });
    });
  });

  describe("textoBusqueda", () => {
    it("deja un texto normal como está, sin los espacios de los bordes", () => {
      expect(textoBusqueda("  Andina  ")).toBe("Andina");
      expect(textoBusqueda("M-100")).toBe("M-100");
    });
    it("cambia por espacio lo que rompe el filtro de la base: coma, paréntesis, comillas, % y *", () => {
      for (const raro of [",", "(", ")", '"', "%", "*", "\\"]) {
        expect(textoBusqueda(`a${raro}b`)).toBe("a b");
      }
      expect(textoBusqueda('Andina, S.A.S (Cali) "x"')).toBe("Andina S.A.S Cali x");
    });
    it("un texto que solo trae símbolos queda vacío (la lista no se filtra)", () => {
      expect(textoBusqueda(' , ( ) " ')).toBe("");
      expect(textoBusqueda("")).toBe("");
    });
  });

  describe("plantillaDeViaje", () => {
    it("copia camión, conductor, empresa, condición y los tramos, sin manifiesto ni anticipo", () => {
      const v = viaje([tramo("regreso", 800_000, 0), tramo("ida", 1_000_000, 200_000)]);
      const p = plantillaDeViaje({ ...v, camionId: "cam1", conductorId: "con1" });
      expect(p).toEqual({
        camionId: "cam1",
        conductorId: "con1",
        cliente: "ANDINA",
        condicion: "anticipo_saldo_finalizar",
        tramos: [
          { manifiesto: "", origen: "Bogotá", destino: "Cali", monto: "1000000", anticipo: "" },
          { manifiesto: "", origen: "Bogotá", destino: "Cali", monto: "800000", anticipo: "" },
        ],
      });
    });
  });

  describe("saldoCliente", () => {
    it("separa lo que debe (cuentas emitidas), lo vencido y lo que aún no se ha cobrado", () => {
      const viajes = [
        viajeDe(1_000_000, "2026-12-01", 200_000), // emitida y vencida: debe 800.000
        viajeDe(500_000, "2026-12-30"), // emitida, sin vencer
        viajeDe(300_000, null), // sin emitir: todavía no se le ha cobrado
        viajeDe(400_000, "2026-11-01", 400_000), // pagada: no debe
      ];
      expect(saldoCliente(viajes, "2026-12-10")).toEqual({ porCobrar: 1_300_000, vencido: 800_000, sinEmitir: 300_000 });
    });
    it("sin viajes, todo en cero", () => {
      expect(saldoCliente([], "2026-12-10")).toEqual({ porCobrar: 0, vencido: 0, sinEmitir: 0 });
    });
  });
});

describe("motivosBloqueo y pagos borrables", () => {
  const abono = { id: "p1", fecha: "2026-12-02", monto: 500, retefuente: 0, ica: 0, tipo: "abono" };
  const anticipo = { id: "p0", fecha: "2026-12-01", monto: 200, retefuente: 0, ica: 0, tipo: "anticipo" };

  it("lista todos los motivos, no solo el primero", () => {
    const v = viaje([tramo("ida", 1_000_000, 0, [abono], "pagada")]);
    expect(motivosBloqueo(v)).toEqual([
      "El viaje tiene abonos registrados: bórralos primero",
      "La comisión ya está descontada o pagada: vuélvela a «por pagar» primero",
    ]);
  });
  it("sin motivos, la lista está vacía", () => {
    expect(motivosBloqueo(viaje([tramo("ida", 1_000_000, 0)]))).toEqual([]);
  });
  it("cada tramo expone sus pagos (sin el anticipo, que es parte del viaje) para poder borrarlos", () => {
    const v = viaje([tramo("ida", 1_000_000, 0, [anticipo, abono])]);
    expect(v.tramos[0].pagos).toEqual([{ id: "p1", fecha: "2026-12-02", tipo: "abono", monto: 500, retefuente: 0, ica: 0 }]);
  });
});

describe("datosDeCuenta", () => {
  const datos = { quien: "Pedro", nit: "1", direccion: "Calle 1", telefono: "3", banco: "Bancolombia", tipoCuenta: "Ahorros", numero: "123" };
  it("saca los datos de quien cobra del documento guardado", () => {
    expect(datosDeCuenta({ documento: { datos } })).toEqual(datos);
  });
  it("completa con vacío lo que falte y recorta lo demás", () => {
    expect(datosDeCuenta({ documento: { datos: { quien: "Ana", otro: "x" } } })).toEqual({
      quien: "Ana", nit: "", direccion: "", telefono: "", banco: "", tipoCuenta: "", numero: "",
    });
  });
  it("sin documento o sin datos devuelve null", () => {
    expect(datosDeCuenta(null)).toBeNull();
    expect(datosDeCuenta({ documento: null })).toBeNull();
    expect(datosDeCuenta({ documento: {} })).toBeNull();
  });
});
