import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, RadialGradient, Rect, Stop } from 'react-native-svg';

type DotProps = {
  size?: number;
  tint: string;
  sleeping?: boolean;
};

function mix(hex: string, other: string, amount: number): string {
  const parse = (value: string) => {
    const clean = value.replace('#', '');
    const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
    const int = parseInt(full.slice(0, 6), 16);
    return [(int >> 16) & 255, (int >> 8) & 255, int & 255];
  };
  const a = parse(hex);
  const b = parse(other);
  const out = a.map((channel, index) => Math.round(channel + (b[index] - channel) * amount));
  return `#${out.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;
}

export function Dot({ size = 66, tint, sleeping = false }: DotProps) {
  const [blinking, setBlinking] = useState(false);

  useEffect(() => {
    if (sleeping) return;
    let timeout: ReturnType<typeof setTimeout>;
    const interval = setInterval(() => {
      setBlinking(true);
      timeout = setTimeout(() => setBlinking(false), 130);
    }, 4200);
    return () => {
      clearInterval(interval);
      clearTimeout(timeout);
    };
  }, [sleeping]);

  const highlight = mix(tint, '#FFFFFF', 0.62);
  const shade = mix(tint, '#000000', 0.42);
  const eyeHeight = sleeping || blinking ? size * 0.03 : size * 0.234;
  const eyeWidth = size * 0.047;
  const eyeGap = size * 0.052;

  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <Defs>
          <RadialGradient id="dotBody" cx="32%" cy="26%" r="82%" fx="26%" fy="20%">
            <Stop offset="0" stopColor={highlight} stopOpacity="1" />
            <Stop offset="0.45" stopColor={tint} stopOpacity="1" />
            <Stop offset="1" stopColor={shade} stopOpacity="1" />
          </RadialGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={size / 2 - 0.5} fill="url(#dotBody)" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={size / 2 - 0.75}
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity={0.18}
          strokeWidth={1}
        />
        <Ellipse
          cx={size * 0.34}
          cy={size * 0.24}
          rx={size * 0.22}
          ry={size * 0.12}
          fill="#FFFFFF"
          fillOpacity={0.13}
          rotation={-24}
          originX={size * 0.34}
          originY={size * 0.24}
        />
        <Rect
          x={size / 2 - eyeGap - eyeWidth / 2}
          y={size / 2 - eyeHeight / 2}
          width={eyeWidth}
          height={eyeHeight}
          rx={eyeWidth / 2}
          fill="#101114"
        />
        <Rect
          x={size / 2 + eyeGap - eyeWidth / 2}
          y={size / 2 - eyeHeight / 2}
          width={eyeWidth}
          height={eyeHeight}
          rx={eyeWidth / 2}
          fill="#101114"
        />
      </Svg>
    </View>
  );
}
