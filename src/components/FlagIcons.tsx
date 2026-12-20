import React from 'react';
import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { Language } from '../types';

const KURDISTAN_SVG = `<svg viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg">
  <rect width="60" height="20" y="0" fill="#ED2024"/>
  <rect width="60" height="20" y="20" fill="#FFFFFF"/>
  <rect width="60" height="20" y="40" fill="#278E43"/>
  <circle cx="30" cy="30" r="8.5" fill="#FEBD11"/>
  <g stroke="#FEBD11" stroke-width="1.8" stroke-linecap="round">
    <line x1="30" y1="16" x2="30" y2="20"/>
    <line x1="30" y1="40" x2="30" y2="44"/>
    <line x1="16" y1="30" x2="20" y2="30"/>
    <line x1="40" y1="30" x2="44" y2="30"/>
    <line x1="20" y1="20" x2="23" y2="23"/>
    <line x1="37" y1="37" x2="40" y2="40"/>
    <line x1="40" y1="20" x2="37" y2="23"/>
    <line x1="23" y1="37" x2="20" y2="40"/>
  </g>
</svg>`;

const IRAQ_SVG = `<svg viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg">
  <rect width="60" height="20" y="0" fill="#CE1126"/>
  <rect width="60" height="20" y="20" fill="#FFFFFF"/>
  <rect width="60" height="20" y="40" fill="#000000"/>
  <circle cx="22" cy="30" r="2.2" fill="#007A3D"/>
  <circle cx="30" cy="30" r="2.2" fill="#007A3D"/>
  <circle cx="38" cy="30" r="2.2" fill="#007A3D"/>
</svg>`;

const UK_SVG = `<svg viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg">
  <rect width="60" height="60" fill="#012169"/>
  <path d="M0,0 L60,60 M60,0 L0,60" stroke="#FFFFFF" stroke-width="10"/>
  <path d="M0,0 L60,60 M60,0 L0,60" stroke="#C8102E" stroke-width="5"/>
  <path d="M30,0 V60 M0,30 H60" stroke="#FFFFFF" stroke-width="14"/>
  <path d="M30,0 V60 M0,30 H60" stroke="#C8102E" stroke-width="8"/>
</svg>`;

export const CircularFlag: React.FC<{ lang: Language; size?: number }> = ({ lang, size = 24 }) => {
  const xml = lang === 'ku' ? KURDISTAN_SVG : lang === 'ar' ? IRAQ_SVG : UK_SVG;
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        overflow: 'hidden',
      }}
    >
      <SvgXml xml={xml} width={size} height={size} />
    </View>
  );
};
