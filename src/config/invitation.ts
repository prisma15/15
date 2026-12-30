export interface GalleryPhotoConfig {
  id: string;
  src: string;
  fallbackSrcs?: string[];
  alt: string;
  caption?: string;
  monogram: string;
}

export const INVITATION_CONFIG = {
  honoreeName: 'Milena Aylen Aguilar',
  honoreeFirstName: 'Milena',
  honoreeLine1: 'Milena Aylen',
  honoreeLine2: 'Aguilar',
  monogram: 'M',
  eventTitle: 'Mis 15 Años',
  heroKicker: 'Te invito a mi fiesta de 15 años',
  heroQuote:
    '“Hay noches que se sueñan toda la vida, y me encantaría compartir la mía con vos.”',
  dateDisplay: 'Sábado 16 · Enero · 2027',
  dateLong: 'Sábado 16 de enero de 2027',
  timeRange: 'De 22:00 a 05:00 hs',
  targetIsoDate: '2027-01-16T22:00:00-03:00',
  endIsoDate: '2027-01-17T05:00:00-03:00',
  eventTimezone: 'America/Argentina/Catamarca',
  dressCode: 'Sport elegante',
  dressCodeNote: 'Comodidad y estilo para disfrutar toda la noche',
  venueName: 'La Dominga Salón de Fiestas',
  venueCity: 'San Isidro, Catamarca',
  mapsQuery: 'La Dominga Salon de Fiestas San Isidro Catamarca',
  whatsappNumber: '5493834068625',
  assets: {
    musicPaths: ['./musica/cancion.mp3', './musica/cancion.m4a'],
    videoPaths: ['./video/fondo.mp4', './video/fondo.webm'],
    envelopeTexturePaths: [
      './textura/sobre.jpg',
      './textura/sobre.png',
      './textura/sobre.webp',
    ],
    galleryPhotos: [
      {
        id: 'foto-1',
        src: './fotos/foto-1.png',
        fallbackSrcs: ['./fotos/foto-1.jpg', './fotos/foto-1.webp'],
        alt: 'Milena Aylen Aguilar — Retrato 1',
        caption: 'Soñando esta gran noche',
        monogram: '15',
      },
      {
        id: 'foto-2',
        src: './fotos/foto-2.png',
        fallbackSrcs: ['./fotos/foto-2.jpg', './fotos/foto-2.webp'],
        alt: 'Milena Aylen Aguilar — Retrato 2',
        caption: 'Brillo, alegría y música',
        monogram: 'M',
      },
      {
        id: 'foto-3',
        src: './fotos/foto-3.png',
        fallbackSrcs: ['./fotos/foto-3.jpg', './fotos/foto-3.webp'],
        alt: 'Milena Aylen Aguilar — Retrato 3',
        caption: 'Un instante inolvidable',
        monogram: '✦',
      },
      {
        id: 'foto-4',
        src: './fotos/foto-4.png',
        fallbackSrcs: ['./fotos/foto-4.jpg', './fotos/foto-4.webp'],
        alt: 'Milena Aylen Aguilar — Retrato 4',
        caption: 'Sábado 16 de Enero · 2027',
        monogram: '2027',
      },
      {
        id: 'foto-5',
        src: './fotos/foto-5.png',
        fallbackSrcs: ['./fotos/foto-5.jpg', './fotos/foto-5.webp'],
        alt: 'Milena Aylen Aguilar — Retrato 5',
        caption: 'Celebrando mis 15 años',
        monogram: '15',
      },
      {
        id: 'foto-6',
        src: './fotos/foto-6.png',
        fallbackSrcs: ['./fotos/foto-6.jpg', './fotos/foto-6.webp'],
        alt: 'Milena Aylen Aguilar — Retrato 6',
        caption: 'Una noche mágica',
        monogram: 'M',
      },
      {
        id: 'foto-7',
        src: './fotos/foto-7.png',
        fallbackSrcs: ['./fotos/foto-7.jpg', './fotos/foto-7.webp'],
        alt: 'Milena Aylen Aguilar — Retrato 7',
        caption: 'Recuerdos para siempre',
        monogram: '✦',
      },
      {
        id: 'foto-8',
        src: './fotos/foto-8.png',
        fallbackSrcs: ['./fotos/foto-8.jpg', './fotos/foto-8.webp'],
        alt: 'Milena Aylen Aguilar — Retrato 8',
        caption: '¡Te espero para festejar!',
        monogram: '15',
      },
    ] as GalleryPhotoConfig[],
  },
} as const;
