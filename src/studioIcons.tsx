// The pictures over the categories of the character studio: curves in the colour of the words.
import type { ReactNode } from 'react'
import type { Category } from './CharacterStudio'

const line = { fill: 'none', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
const art: Record<Category | 'devices' | 'pencil' | 'turn' | 'male' | 'female', ReactNode> = {
  Body: <><circle cx="12" cy="6.600" r="3.800" fill="currentColor" /><path d="M4.500 21q0-8.500 7.500-8.500t7.500 8.500Z" fill="currentColor" /></>,
  Face: <><circle cx="12" cy="12" r="8.800" {...line} /><path d="M8.400 14.400q3.600 3.400 7.200 0" {...line} /><circle cx="9" cy="10" r="1.300" fill="currentColor" /><circle cx="15" cy="10" r="1.300" fill="currentColor" /></>,
  Hair: <><path d="M4 14Q2.500 3 12 3t8 11q-1.500-1-2-4-5 .5-8-2.500-1 3.500-4 4.500-.5 1.500-2 2Z" fill="currentColor" /><path d="M6.200 14.500q.8 6 5.800 6t5.800-6" {...line} /></>,
  Top: <path d="M8.500 3.500q3.500 2.800 7 0l6 3.800-2.300 4.500-2.200-1V20.500H7v-9.700l-2.200 1-2.300-4.500Z" fill="currentColor" />,
  Bottom: <path d="M6 3.500h12l1.500 17h-5.200L12 10.500 9.700 20.500H4.500Z" fill="currentColor" />,
  Shoes: <><path d="M3 7.500q3 2 6-.5 2.500 5 7 5.800 5 .8 5 4.200H3Z" fill="currentColor" /><path d="M3 19.800h18" {...line} /></>,
  Accessories: <><circle cx="6.800" cy="13" r="3.800" {...line} /><circle cx="17.200" cy="13" r="3.800" {...line} /><path d="M10.600 12q1.400-1.200 2.800 0M3.400 11l1.200-4M20.600 11l-1.200-4" {...line} /></>,
  Circus: <><path d="M12 5.500q2 5.500 9 8H3q7-2.500 9-8Z" fill="currentColor" /><path d="M5 13.500V20.500h4.500q0-4 2.500-5 2.500 1 2.500 5H19v-7Z" fill="currentColor" /><path d="M12 6V2.800l3.500 1.200L12 5" {...line} strokeWidth="1.400" /></>,
  Dresses: <path d="M8 3q0 2.500 4 3 4-.500 4-3l1 0-.8 7.500 4.300 10H3.500l4.300-10L7 3Z" fill="currentColor" />,
  devices: <><path d="M10 18H4.500V5h15v3" {...line} /><rect x="13.500" y="11" width="7" height="9.500" rx="1.600" fill="currentColor" /></>,
  pencil: <path d="M4 20l1-5L15.500 4.500l4 4L9 19Z" fill="currentColor" />,
  // Trousers and a skirt, side by side as on a door.
  male: <><circle cx="12" cy="4.600" r="3.200" fill="currentColor" /><path d="M7.500 9h9q1.500 0 1.500 1.500V16h-2.200v6h-3.200v-5h-1.200v5H8.200v-6H6v-5.500Q6 9 7.500 9Z" fill="currentColor" /></>,
  female: <><circle cx="12" cy="4.600" r="3.200" fill="currentColor" /><path d="M9.500 9h5q1.200 0 1.600 1.200L19 17.500h-4V22h-2v-4.500h-2V22H9v-4.500H5l2.900-7.300Q8.300 9 9.500 9Z" fill="currentColor" /></>,
  turn: <><circle cx="12" cy="5" r="3" fill="currentColor" /><path d="M8 15q-.5-6 4-6t4 6Z" fill="currentColor" /><path d="M6.500 14.500Q3 15.500 3 17q0 3.200 9 3.200 9 0 9-3.200 0-1.500-3.500-2.500M9.500 17.500l2.800 2.700-2.800 2.600" {...line} strokeWidth="1.900" /></>,
}
export const StudioIcon = ({ kind }: { kind: keyof typeof art }) => <svg className="ui-icon" viewBox="0 0 24 24" aria-hidden="true">{art[kind]}</svg>
