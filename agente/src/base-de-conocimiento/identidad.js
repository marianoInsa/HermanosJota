export const BRAND_IDENTITY = Object.freeze({
  name: "Hermanos Jota",
  tagline: "Redescubriendo el arte de vivir",
  showroom: {
    address: "Av. San Juan 2847, Barrio de San Cristóbal, Ciudad Autónoma de Buenos Aires, Argentina",
    hours: "Lunes a viernes de 10:00 a 19:00; sábados de 10:00 a 14:00",
  },
  channels: {
    emailGeneral: "info@hermanosjota.com.ar",
    emailSales: "ventas@hermanosjota.com.ar",
    whatsapp: "+54 11 4567-8900",
    instagram: "@hermanosjota_ba",
    contactPath: "/contacto",
  },
});

export const FALLBACK_CONTACT_MESSAGE =
  `Podés comunicarte con nuestro equipo en ${BRAND_IDENTITY.channels.emailGeneral}, por WhatsApp al ${BRAND_IDENTITY.channels.whatsapp} o desde la sección de contacto (${BRAND_IDENTITY.channels.contactPath}).`;
