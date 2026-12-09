export const locations = {
    'church': { name: 'Glenunga', lat: -34.945, lon: 138.636 },
    'mount-lofty': { name: 'Mount Lofty', lat: -34.975, lon: 138.708 },
    'pengana-long-ridge-loop': { name: 'Pengana long ridge loop', lat: -34.95807971637579, lon: 138.67449803750165 },
} as const;

export type LocationKey = keyof typeof locations;
export const locationKeys = Object.keys(locations) as [LocationKey, ...LocationKey[]];
