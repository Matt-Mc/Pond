import { useId } from 'react';
import { ClipPath, Defs, Ellipse, G, Path, Rect } from 'react-native-svg';
import type { FrogFrame } from '../lib/frogSceneTypes';
import type { PondThemePalette } from '../lib/theme/pondTheme';

const OUTLINE = '#3F5C4D';
const SKIN = '#A5C480';
const BELLY = '#CDDA9D';
const CHEEK = '#F1DEB0';
const CONTOUR = {
  fill: SKIN,
  stroke: OUTLINE,
  strokeWidth: 2.2,
  strokeLinejoin: 'round',
  strokeLinecap: 'round',
} as const;

function FrogFace({ eyesClosed }: { eyesClosed: number }) {
  return (
    <G>
      <Path
        d="M-17 -4 C-27 -8 -27 -18 -20 -23 C-23 -32 -18 -38 -12 -38 Q-6 -38 -4 -33 Q1 -35 7 -33 Q10 -39 15 -39 C22 -39 25 -32 22 -24 C29 -19 28 -9 21 -5 C14 1 -9 2 -17 -4Z"
        {...CONTOUR}
      />
      <Ellipse cx={-14} cy={-15} rx={3.7} ry={3.1} fill={CHEEK} />
      <Ellipse cx={17} cy={-16} rx={3.7} ry={3.1} fill={CHEEK} />
      <Path d="M-3 -19 Q2 -14 7 -20" fill="none" stroke={OUTLINE} strokeWidth={1.8} strokeLinecap="round" />
      {[-12, 15].map((x) => (
        <G key={x} transform={`translate(${x} -29)`}>
          <Ellipse cx={0} cy={0} rx={3.1} ry={4.5 - 3.5 * eyesClosed} fill={OUTLINE} opacity={1 - eyesClosed} />
          <Path
            d="M-4 -1 Q0 2.8 4 -1"
            fill="none"
            stroke={OUTLINE}
            strokeWidth={2.3}
            strokeLinecap="round"
            opacity={eyesClosed}
          />
        </G>
      ))}
    </G>
  );
}

export default function PondFrogArt({ frame, palette }: { frame: FrogFrame; palette: PondThemePalette }) {
  const clipId = `frog-water-${useId().replace(/:/g, '')}`;
  const { pose, x, y, facing, eyesClosed, extension, wake, ripple } = frame;

  return (
    <G>
      {ripple !== null && (
        <Ellipse
          cx={0}
          cy={0}
          rx={34 + 45 * ripple}
          ry={8 + 13 * ripple}
          fill="none"
          stroke={palette.light}
          strokeWidth={2.2}
          opacity={0.65 * (1 - ripple)}
        />
      )}
      <G transform={`translate(${x} ${y}) scale(${facing} 1)`}>
        {pose === 'swimming' ? (
          <>
            <Defs>
              <ClipPath id={clipId}>
                <Rect x={-32} y={-32} width={64} height={32} />
              </ClipPath>
            </Defs>
            <G clipPath={`url(#${clipId})`}>
              <G transform="translate(0 14)">
                <FrogFace eyesClosed={eyesClosed} />
              </G>
            </G>
            <Path
              d="M-35 -1 Q-25 3 -15 0 T9 0 T32 -1"
              fill="none"
              stroke={palette.reed}
              strokeWidth={2.5}
              strokeLinecap="round"
              opacity={0.75}
            />
            <Path
              d={`M${-42 - 28 * wake} 3 Q-29 10 -9 6 M${-33 - 22 * wake} 10 Q-23 14 -17 12`}
              fill="none"
              stroke={palette.light}
              strokeWidth={2.2}
              strokeLinecap="round"
              opacity={0.78 * wake}
            />
          </>
        ) : pose === 'hopping' ? (
          <G transform={`rotate(${8 * extension})`}>
            <Path
              d="M-14 -36 Q-28 -39 -33 -50 Q-34 -54 -31 -53 L-27 -49 Q-30 -56 -27 -57 Q-24 -57 -22 -51 Q-20 -56 -18 -53 L-18 -48 Q-16 -43 -10 -43Z"
              {...CONTOUR}
            />
            <Path
              d="M15 -36 Q29 -39 34 -51 Q35 -55 32 -54 L28 -50 Q31 -57 28 -58 Q25 -58 23 -52 Q21 -57 19 -54 L19 -49 Q17 -43 11 -43Z"
              {...CONTOUR}
            />
            <G transform={`translate(0 ${8 * extension}) rotate(${-16 * extension} -11 -16)`}>
              <Path
                d="M-10 -22 C-26 -22 -31 -12 -23 -7 L-15 -3 Q-26 0 -24 4 Q-23 6 -18 3 Q-20 8 -17 8 Q-15 8 -12 4 Q-12 8 -9 7 Q-6 6 -8 2 Q-5 -5 -15 -11 L-8 -13Z"
                {...CONTOUR}
              />
            </G>
            <G transform={`translate(0 ${5 * extension}) rotate(${20 * extension} 13 -16)`}>
              <Path
                d="M11 -22 C27 -22 32 -13 23 -8 L16 -4 Q26 0 24 4 Q23 6 19 3 Q20 8 17 8 Q15 8 12 4 Q12 8 9 7 Q6 5 8 1 Q6 -5 15 -12 L8 -13Z"
                {...CONTOUR}
              />
            </G>
            <Path d="M-17 -39 Q-24 -18 -15 -10 C-8 -3 11 -3 17 -11 Q24 -19 18 -39Z" {...CONTOUR} />
            <Ellipse cx={1} cy={-20} rx={12} ry={11} fill={BELLY} />
            <G transform="translate(0 -21)">
              <FrogFace eyesClosed={eyesClosed} />
            </G>
          </G>
        ) : (
          <G>
            <Path
              d="M-14 -26 C-26 -23 -32 -12 -29 -5 Q-27 -1.1 -23 -1.1 Q-20 -1.1 -20 -4 Q-19 -1.1 -15 -1.1 Q-12 -1.1 -12 -4 Q-10 -1.1 -6 -1.1 Q-2 -1.1 -3 -5 L4 -5 Q3 -1.1 7 -1.1 Q11 -1.1 13 -4 Q13 -1.1 16 -1.1 Q20 -1.1 21 -4 Q21 -1.1 24 -1.1 Q28 -1.1 30 -5 C33 -12 26 -23 15 -26Z"
              {...CONTOUR}
            />
            <G transform="translate(0 -10)">
              <FrogFace eyesClosed={eyesClosed} />
            </G>
          </G>
        )}
      </G>
    </G>
  );
}
