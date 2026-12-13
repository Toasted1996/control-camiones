// Función programada de Netlify: cada hora llama a la tarea de avisos de la app, que decide si es la
// hora de config.hora_aviso y qué avisar. Netlify solo corre funciones programadas en el sitio
// publicado (no en vistas previas). URL la pone Netlify; CRON_SECRET va en sus variables de entorno.
export default async function avisos() {
  const respuesta = await fetch(`${process.env.URL}/api/cron/avisos`, {
    headers: { authorization: `Bearer ${process.env.CRON_SECRET}` },
  });
  console.log("avisos", respuesta.status, await respuesta.text());
}

export const config = { schedule: "@hourly" };
