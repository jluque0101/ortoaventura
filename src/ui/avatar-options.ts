import type { AvatarConfig } from '../domain/types';

export const AVATAR_OPTIONS = {
  skin: [
    { id: 'light', label: 'Clara', color: '#fde2c4' },
    { id: 'warm', label: 'Cálida', color: '#f1c27d' },
    { id: 'olive', label: 'Oliva', color: '#d8a47f' },
    { id: 'brown', label: 'Morena', color: '#a5694f' },
    { id: 'dark', label: 'Ébano', color: '#6b3e26' },
  ],
  hairStyle: [
    { id: 'short', label: 'Corto' },
    { id: 'long', label: 'Melena' },
    { id: 'curly', label: 'Rizado' },
    { id: 'pirate', label: 'Bandana' },
    { id: 'cap', label: 'Gorra' },
    { id: 'crown', label: 'Corona' },
  ],
  hairColor: [
    { id: 'black', label: 'Negro', color: '#1e293b' },
    { id: 'brown', label: 'Castaño', color: '#5c3a21' },
    { id: 'blonde', label: 'Rubio', color: '#eab308' },
    { id: 'red', label: 'Pelirrojo', color: '#c2410c' },
    { id: 'blue', label: 'Azul Marino', color: '#0284c7' },
  ],
  accessory: [
    { id: 'none', label: 'Ninguno' },
    { id: 'glasses', label: 'Gafas' },
    { id: 'sunglasses', label: 'Gafas de sol' },
    { id: 'eyepatch', label: 'Parche pirata' },
    { id: 'monocle', label: 'Monóculo' },
    { id: 'headphones', label: 'Auriculares' },
  ],
  shirtColor: [
    { id: 'sky', label: 'Azul Océano', color: '#0284c7' },
    { id: 'emerald', label: 'Verde Isla', color: '#059669' },
    { id: 'amber', label: 'Oro Pirata', color: '#d97706' },
    { id: 'rose', label: 'Coral', color: '#e11d48' },
    { id: 'indigo', label: 'Índigo', color: '#4f46e5' },
  ],
  companion: [
    { id: 'owl', label: 'Profesor Ulises (Búho)', emoji: '🦉' },
    { id: 'parrot', label: 'Capitán Plumas (Loro)', emoji: '🦜' },
    { id: 'fox', label: 'Félix el Astuto (Zorro)', emoji: '🦊' },
    { id: 'turtle', label: 'Sabia Marina (Tortuga)', emoji: '🐢' },
    { id: 'dolphin', label: 'Chispa (Delfín)', emoji: '🐬' },
    { id: 'dragon', label: 'Ignis (Dragón)', emoji: '🐉' },
    { id: 'cat', label: 'Bigotes (Gato)', emoji: '🐱' },
    { id: 'octopus', label: 'Tinta (Pulpo)', emoji: '🐙' },
  ],
};

export const DEFAULT_AVATAR: AvatarConfig = {
  skin: 'warm',
  hairStyle: 'short',
  hairColor: 'brown',
  accessory: 'none',
  shirtColor: 'sky',
  companion: 'owl',
};
