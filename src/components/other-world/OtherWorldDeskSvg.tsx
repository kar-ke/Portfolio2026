import { memo, type CSSProperties, type RefObject } from 'react';
import { OTHER_WORLD_COPY } from '../../config/hobbies';

const MONITOR_WINDOW_PATH =
  'M 122 52.8 C 131 51.8, 143 52, 150.2 52.9 C 154.2 53.5, 156 56.2, 155.8 60.8 C 155.5 68.5, 155.4 76.2, 154.8 82.6 C 154.4 86.2, 151.8 88.1, 147.6 88.3 C 138.8 88.7, 129.5 88.6, 122.4 87.9 C 118.4 87.4, 116.5 84.8, 116.6 80.4 C 116.8 72.8, 116.9 65, 117.4 58.6 C 117.7 54.8, 119.2 53.2, 122 52.8 Z';

interface OtherWorldDeskSvgProps {
  className?: string;
  style?: CSSProperties;
  viewBox?: string;
  svgRef?: RefObject<SVGSVGElement | null>;
  deskGroupRef?: RefObject<SVGGElement | null>;
  sceneTextRef?: RefObject<SVGGElement | null>;
  windowVeilRef?: RefObject<SVGPathElement | null>;
  enableWindowCutout?: boolean;
  showSceneText?: boolean;
  compactLayout?: boolean;
}

/**
 * Unified "Welcome to my other world" typography + monochrome hand-drawn desk illustration.
 *
 * All elements live inside one vector SVG coordinate space so headlines stay world-locked
 * to the desk while the native viewBox zooms cleanly into the laptop screen bezel.
 */
export const OtherWorldDeskSvg = memo(function OtherWorldDeskSvg({
  className = '',
  style,
  viewBox = '0 0 360 250',
  svgRef,
  deskGroupRef,
  sceneTextRef,
  windowVeilRef,
  enableWindowCutout = false,
  showSceneText = false,
  compactLayout = false,
}: OtherWorldDeskSvgProps) {
  const ink = '#1D1D1F';
  const subtleInk = '#6E6E73';
  const paper = '#FCFCFB';
  const fontFamily = 'var(--font-sans)';
  const windowMaskUrl = enableWindowCutout ? 'url(#other-world-window-mask)' : undefined;

  return (
    <svg
      ref={svgRef}
      viewBox={viewBox}
      preserveAspectRatio="xMidYMid meet"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
      style={style}
    >
      {enableWindowCutout && (
        <defs>
          <mask
            id="other-world-window-mask"
            maskUnits="userSpaceOnUse"
            x="-4000"
            y="-4000"
            width="8000"
            height="8000"
          >
            <rect x="-4000" y="-4000" width="8000" height="8000" fill="white" />
            <g transform="translate(180 125) scale(1.1) translate(-180 -125)">
              <path d={MONITOR_WINDOW_PATH} fill="black" />
            </g>
          </mask>
        </defs>
      )}

      {/* Opaque paper backdrop + desk illustration with transparent window cutout inside monitor square */}
      <g ref={deskGroupRef} data-testid="other-world-desk-illustration">
        <g mask={windowMaskUrl}>
          {enableWindowCutout && (
            <rect
              x="-4000"
              y="-4000"
              width="8000"
              height="8000"
              fill={paper}
            />
          )}

          {/* Monochrome hand-drawn designer desk illustration centered around (180, 125), scaled +10% */}
          <g
            transform="translate(180 125) scale(1.1) translate(-180 -125)"
            stroke={ink}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
        {/* Wall horizon hint behind desk */}
        <path
          d="M 48 117 C 61 116.5, 74 116.8, 86 116.6 M 274 116.8 C 287 116.5, 300 116.9, 312 117.2"
          strokeWidth="1.25"
        />

        {/* Wall pinboard / 6-box task grid (top-right behind laptop) */}
        <g data-testid="desk-wall-board">
          <path
            d="M 205 17 C 228 15.2, 256 15.6, 276 17.2 C 279.6 17.6, 281.4 20.1, 281 24 C 280.4 37, 280.8 49, 279.6 60.5 C 279.2 63.8, 276.8 65.4, 273.5 65.2 C 251 64.5, 226 64.8, 206 64.4 C 202.8 64.2, 201 62, 201.2 58.6 C 201.6 46, 201.2 33, 201.8 21.4 C 202 18.6, 203.2 17.2, 205 17 Z"
            fill={paper}
            strokeWidth="1.55"
          />
          {/* Corner pin dots */}
          <circle cx="206.5" cy="21.5" r="0.9" fill={ink} stroke="none" />
          <circle cx="275.5" cy="21.8" r="0.9" fill={ink} stroke="none" />
          <circle cx="206.5" cy="59.8" r="0.9" fill={ink} stroke="none" />
          <circle cx="274.8" cy="60" r="0.9" fill={ink} stroke="none" />

          {/* Row 1 cards */}
          <path
            d="M 212 24.5 C 216 24, 222 24.2, 225.5 24.8 C 227 25.2, 227.4 26.8, 227.1 29.5 C 226.9 32.8, 227 35.8, 226.4 37.6 C 225.8 39, 224 39.2, 220 39.1 C 216.2 39, 213.4 39.2, 211.8 38.4 C 210.6 37.6, 210.5 34.5, 210.7 30.8 C 210.8 27.6, 210.8 24.8, 212 24.5 Z"
            strokeWidth="1.25"
          />
          <path
            d="M 234.5 24.3 C 239 24, 245 24.2, 248.4 24.8 C 249.8 25.2, 250.1 27, 249.8 30.2 C 249.6 33.4, 249.7 36, 249 37.8 C 248.3 39.2, 246.2 39.3, 242.4 39.2 C 238.4 39.1, 235.6 39.3, 234 38.3 C 232.9 37.4, 232.9 34.2, 233.1 30.6 C 233.2 27.4, 233.3 24.6, 234.5 24.3 Z"
            strokeWidth="1.25"
          />
          <path
            d="M 256.8 24.6 C 261.2 24.2, 267 24.5, 270.4 25.1 C 271.8 25.5, 272.1 27.4, 271.8 30.6 C 271.6 33.8, 271.5 36.2, 270.8 38 C 270.1 39.4, 268.2 39.4, 264.4 39.3 C 260.4 39.2, 257.6 39.4, 256.1 38.4 C 255 37.5, 255.1 34.4, 255.3 30.8 C 255.4 27.6, 255.6 24.9, 256.8 24.6 Z"
            strokeWidth="1.25"
          />

          {/* Row 2 cards */}
          <path
            d="M 212 45.2 C 216.2 44.8, 222 45, 225.4 45.5 C 226.8 45.9, 227.2 47.6, 226.9 50.8 C 226.7 53.9, 226.8 56.4, 226.1 58.1 C 225.4 59.4, 223.4 59.5, 219.6 59.4 C 215.8 59.3, 213.2 59.5, 211.7 58.5 C 210.6 57.6, 210.6 54.6, 210.8 51.2 C 210.9 48.2, 210.9 45.5, 212 45.2 Z"
            strokeWidth="1.25"
          />
          <path
            d="M 234.5 45 C 239 44.7, 245 45, 248.3 45.5 C 249.7 45.9, 250 47.8, 249.7 51 C 249.5 54, 249.5 56.5, 248.8 58.2 C 248.1 59.5, 246.2 59.6, 242.2 59.5 C 238.4 59.4, 235.6 59.6, 234.1 58.6 C 233 57.7, 233 54.8, 233.2 51.4 C 233.3 48.2, 233.4 45.3, 234.5 45 Z"
            strokeWidth="1.25"
          />
          <path
            d="M 256.8 45.2 C 261.2 44.9, 267 45.2, 270.3 45.8 C 271.7 46.2, 272 48, 271.7 51.2 C 271.5 54.2, 271.5 56.6, 270.8 58.3 C 270.1 59.6, 268 59.7, 264.2 59.6 C 260.4 59.5, 257.6 59.6, 256.1 58.6 C 255 57.7, 255 54.8, 255.2 51.4 C 255.4 48.3, 255.5 45.5, 256.8 45.2 Z"
            strokeWidth="1.25"
          />
          {/* Hand-drawn checkmark on bottom-right tile */}
          <path
            d="M 259.2 52.8 C 261.1 54.6, 262.4 56.2, 263.4 57.2 C 266.2 52.8, 269.6 47.4, 274.2 42.4"
            strokeWidth="1.7"
          />
        </g>

        {/* Desk legs peeking beneath front edge */}
        <path
          d="M 67 229.5 C 67.2 234.5, 67.5 239, 67.8 243 M 74.5 230.2 C 74.6 235, 74.8 239.2, 75 242.8"
          strokeWidth="1.45"
        />
        <path
          d="M 285.5 230.2 C 285.3 235, 285 239.2, 284.8 242.8 M 293 229.5 C 292.7 234.5, 292.4 239, 292.1 243"
          strokeWidth="1.45"
        />

        {/* Desk tabletop perspective outline + front bevel */}
        <path
          d="M 86 116 C 72 138, 52 174, 41.5 203 C 38.4 211.5, 42.6 220.4, 53.5 222.4 C 118 227.6, 242 227.6, 306.5 222.4 C 317.4 220.4, 321.6 211.5, 318.5 203 C 308 174, 288 138, 274 116"
          fill={paper}
          strokeWidth="1.7"
        />
        <path
          d="M 44 218.5 C 46.5 224.2, 52 227.2, 62 228.2 C 122 232.2, 238 232.2, 298 228.2 C 308 227.2, 313.5 224.2, 316 218.5"
          strokeWidth="1.4"
        />

        {/* Potted cactus / succulent on right */}
        <g data-testid="desk-plant">
          {/* Cactus stems */}
          <path
            d="M 244.5 91 C 242.8 84, 241.5 76.5, 244 72.2 C 246 69, 249.6 70.6, 250.2 76.2 C 250.5 79.4, 250.2 84.5, 250.2 90.4"
            fill={paper}
            strokeWidth="1.4"
          />
          <path
            d="M 251.5 90.2 C 251.2 82.4, 252.4 74.8, 256.2 74.2 C 259.6 73.7, 261.2 78.6, 260.4 85.4 C 260.1 87.6, 259.8 89.2, 259.6 90.6"
            fill={paper}
            strokeWidth="1.4"
          />
          <path
            d="M 261.2 90.8 C 261.8 84.5, 263.8 75.5, 267.8 75.2 C 271.2 75, 271.6 81.2, 269.2 87.8 C 268.6 89.4, 268.1 90.4, 267.8 91.2"
            fill={paper}
            strokeWidth="1.4"
          />
          {/* Tiny cactus arm + spine marks */}
          <path
            d="M 243.4 82 C 240.2 81.2, 239.2 78.4, 240.6 76.4 M 269.4 82.6 C 272.2 81.4, 273 78.8, 271.8 76.8"
            strokeWidth="1.25"
          />
          <path
            d="M 246.4 76.5 L 246.8 78.5 M 255.6 79.4 L 255.9 81.4 M 266.2 80.5 L 265.8 82.5"
            strokeWidth="1.05"
          />
          {/* Pot rim & body */}
          <path
            d="M 239.5 91.5 C 248 93.8, 262 93.8, 271.5 91.5 C 272.4 97.6, 270.4 106.4, 266.8 109.8 C 261.5 112.4, 249.5 112.4, 244.2 109.8 C 240.6 106.4, 238.6 97.6, 239.5 91.5 Z"
            fill={paper}
            strokeWidth="1.5"
          />
          <path
            d="M 240.2 91.4 C 247.6 89.2, 263.4 89.2, 270.8 91.4"
            strokeWidth="1.2"
          />
          <path
            d="M 240.4 97.4 C 249 99.4, 262 99.4, 270.6 97.4"
            strokeWidth="1.15"
          />
        </g>

        {/* Open laptop — focal portal centered at inner screen (155.5, 72) */}
        <g data-testid="desk-laptop">
          {/* Outer lid bezel */}
          <path
            d="M 97.5 33.4 C 134 31.8, 178 31.9, 213.5 33.6 C 218.2 33.9, 220.4 36.8, 219.8 41.8 C 218.8 64, 218.2 87, 216.8 106.2 C 216.4 109.4, 214.2 110.8, 210.8 110.8 C 174 111.4, 136 111.4, 100.2 110.8 C 96.8 110.8, 94.6 109.4, 94.2 106.2 C 92.8 87, 92.2 64, 91.2 41.8 C 90.6 36.8, 92.8 33.9, 97.5 33.4 Z"
            fill={paper}
            strokeWidth="1.75"
          />

          {/* Inner screen bezel (bounds: x 101..210, y 40..104 -> center 155.5, 72) */}
          <path
            d="M 103.5 40.4 C 137 39.4, 174 39.5, 207.5 40.4 C 209.6 40.5, 210.4 42, 210.2 44.4 C 209.4 64, 209 84, 208 101.2 C 207.8 103.4, 206.4 104.2, 204.2 104.2 C 172 104.6, 139 104.6, 106.8 104.2 C 104.6 104.2, 103.2 103.4, 103 101.2 C 102 84, 101.6 64, 100.8 44.4 C 100.6 42, 101.4 40.5, 103.5 40.4 Z"
            fill={paper}
            strokeWidth="1.45"
          />

          {/* Minimalist UI card (drawn unmasked below as the portal window) + pointer arrow inside laptop screen */}
          {!enableWindowCutout && (
            <path d={MONITOR_WINDOW_PATH} strokeWidth="1.5" />
          )}
          <path
            d="M 171.6 69.2 C 176.2 71.2, 181.4 73.1, 185.8 74.8 C 183 76.4, 180.6 77.9, 179.4 79.2 C 178.1 80.7, 176.9 83.2, 175.6 86.2 C 174.1 80.8, 172.8 74.8, 171.6 69.2 Z"
            fill={paper}
            strokeWidth="1.55"
          />

          {/* Keyboard deck (perspective base) */}
          <path
            d="M 96 111 C 90 123, 82.5 137.5, 78.4 146.5 C 77.4 148.8, 79 150.6, 82.2 150.8 C 128 152.2, 182 152.2, 224.8 150.8 C 228 150.6, 229.6 148.8, 228.6 146.5 C 224.5 137.5, 217 123, 211 111"
            fill={paper}
            strokeWidth="1.7"
          />
          {/* Front deck lip */}
          <path
            d="M 79.4 149.4 C 80.2 152.6, 82.6 154.2, 86.5 154.4 C 130 155.8, 179 155.8, 220.5 154.4 C 224.4 154.2, 226.8 152.6, 227.6 149.4"
            strokeWidth="1.35"
          />

          {/* Sketched keyboard tray & rows */}
          <path
            d="M 101 116.5 L 206 116.5 L 214.5 131.5 L 92.5 131.5 Z"
            strokeWidth="1.15"
          />
          <path
            d="M 99.5 121.2 C 132 120.8, 176 120.8, 207.8 121.2 M 96.5 126.2 C 131 125.9, 177 125.9, 210.8 126.2"
            strokeWidth="1.05"
          />
          {/* Trackpad */}
          <path
            d="M 134.5 135.8 C 146 135.4, 160 135.4, 171.5 135.8 C 173.2 136, 174 137.2, 174.4 139.2 C 174.8 141.4, 174.4 143.6, 172.6 144 C 160.5 144.4, 145.5 144.4, 133.4 144 C 131.6 143.6, 131.2 141.4, 131.6 139.2 C 132 137.2, 132.8 136, 134.5 135.8 Z"
            strokeWidth="1.15"
          />
        </g>

        {/* Coffee mug on right */}
        <g data-testid="desk-mug">
          {/* Mug handle */}
          <path
            d="M 285.5 137.5 C 294.5 136.5, 298.8 141.6, 297.2 148.6 C 295.8 154.6, 291 157.8, 284.8 157.2"
            strokeWidth="1.55"
          />
          <path
            d="M 286.2 141.4 C 291.2 141, 293.6 144, 292.6 148.2 C 291.8 151.6, 289 153.4, 285.4 153"
            strokeWidth="1.1"
          />
          {/* Mug body */}
          <path
            d="M 255.8 132.4 C 255.2 144, 255.8 156.8, 257.6 164.6 C 258.6 168.4, 264.5 170.4, 271.2 170.4 C 277.9 170.4, 283.4 168.4, 284.4 164.6 C 286 156.8, 286.6 144, 286 132.4"
            fill={paper}
            strokeWidth="1.55"
          />
          {/* Rim ellipse */}
          <path
            d="M 255.8 132.4 C 256.4 128.4, 263.4 126.8, 271 126.8 C 278.6 126.8, 285.4 128.4, 286 132.4 C 285.4 136.2, 278.6 137.8, 271 137.8 C 263.4 137.8, 256.4 136.2, 255.8 132.4 Z"
            fill={paper}
            strokeWidth="1.45"
          />
          {/* Monochrome dark coffee liquid inside */}
          <path
            d="M 259.6 133.2 C 261.8 131.1, 266.6 130.2, 271 130.2 C 275.4 130.2, 280.2 131.1, 282.4 133.2 C 279.6 135.4, 275.4 136.1, 271 136.1 C 266.6 136.1, 262.4 135.4, 259.6 133.2 Z"
            fill={ink}
            stroke="none"
          />
          {/* Gentle hand-drawn steam wisps */}
          <path
            d="M 266.5 122.4 C 265.2 119.2, 267.8 117.4, 266.8 114.2 M 274.2 121.6 C 273 118.6, 275.4 116.8, 274.6 113.8"
            strokeWidth="1.05"
          />
        </g>

        {/* Drawing tablet cable curving organically from laptop to pen tablet */}
        <path
          d="M 222 141 C 236 142.5, 241.5 151.5, 235 158.8 C 228.5 166, 206 163.5, 204 172.5 C 203.2 175.4, 203.8 177.2, 204.2 178.4"
          strokeWidth="1.35"
        />

        {/* Open spiral sketchbook + fineliner pen (front left) */}
        <g data-testid="desk-sketchbook">
          {/* Bottom page stack thickness */}
          <path
            d="M 55.5 186.5 C 68.5 198.5, 86.5 212.5, 97.5 219.6 C 99.6 220.8, 102.2 220.6, 104.5 219 C 115 211.6, 126.5 203.8, 134 198.2"
            strokeWidth="1.3"
          />
          {/* Top sketchbook page */}
          <path
            d="M 88.2 162.8 C 99.5 170.5, 118 182.8, 132.4 192.4 C 134.5 193.8, 134.8 196, 132.8 197.6 C 122.4 205.2, 110.5 212.8, 102.4 217.2 C 100.2 218.4, 97.8 218.2, 95.6 216.6 C 82.6 207.2, 66.4 194.2, 56.2 184.4 C 54.4 182.6, 54.6 180.4, 56.6 178.8 C 65.8 172.6, 76.2 166.4, 83.4 162.8 C 85.2 161.9, 86.8 161.9, 88.2 162.8 Z"
            fill={paper}
            strokeWidth="1.55"
          />
          {/* Spiral wire rings along top-left edge */}
          <path
            d="M 60.5 176.2 C 58.6 174.4, 60.8 171.6, 63.4 173.4 M 67 172 C 65.2 170.2, 67.4 167.5, 70 169.2 M 73.6 168.1 C 71.8 166.3, 74 163.6, 76.6 165.4 M 80.2 164.4 C 78.5 162.6, 80.6 160, 83.2 161.8"
            strokeWidth="1.25"
          />
          {/* Hand-sketched "Aa" typography study on page */}
          <path
            d="M 85.4 195.8 L 83.8 180.6 L 97.6 189.2 M 84.8 190.4 L 93.4 186.2"
            strokeWidth="1.45"
          />
          <path
            d="M 107.2 192.4 C 103.5 190.2, 99 192.2, 98.4 195.8 C 97.9 198.6, 100.6 200.4, 103.8 199.4 C 106.4 198.5, 108 195.8, 107.2 192.4 Z M 106.4 191.8 C 108.4 194.2, 110.2 197.2, 112.4 198.8"
            strokeWidth="1.35"
          />
          {/* Fineliner pen resting diagonally beside notebook */}
          <path
            d="M 118.4 166.8 C 127.6 173.8, 138.8 182.6, 146.4 188.6 L 149.8 193.6 L 143.6 192 C 136 186, 124.8 177.2, 115.6 170.2 C 114.6 169.4, 114.8 168, 115.8 167 C 116.6 166.2, 117.6 166.2, 118.4 166.8 Z"
            fill={paper}
            strokeWidth="1.4"
          />
          <path d="M 121.8 170.2 L 119.2 173.2" strokeWidth="1.15" />
        </g>

        {/* Drawing pen tablet + stylus (front center-right) */}
        <g data-testid="desk-tablet">
          {/* Tablet chassis */}
          <path
            d="M 171 178.4 C 193 177.4, 217 177.4, 237 178.4 C 240.2 178.6, 242 180.6, 242.8 184.2 C 244.6 193, 246.4 202.8, 247.4 209.6 C 247.8 212.8, 245.8 215.2, 242.4 215.4 C 218 216.6, 190 216.6, 165.6 215.4 C 162.2 215.2, 160.2 212.8, 160.6 209.6 C 161.6 202.8, 163.4 193, 165.2 184.2 C 166 180.6, 167.8 178.6, 171 178.4 Z"
            fill={paper}
            strokeWidth="1.6"
          />
          {/* Solid dark ink top control strip */}
          <path
            d="M 166.6 184.5 C 167.2 181.2, 168.8 179.4, 171.6 179.2 C 193 178.3, 215 178.3, 236.4 179.2 C 239.2 179.4, 240.8 181.2, 241.4 184.5 L 242 187.4 C 216 186.6, 192 186.6, 166 187.4 Z"
            fill={ink}
            stroke="none"
          />
          {/* Subtle inner drawing bounds corner ticks */}
          <path
            d="M 167.5 193.5 L 166.6 209.2 C 190 210.2, 218 210.2, 241.4 209.2 L 240.5 193.5"
            strokeWidth="1.0"
          />

          {/* Stylus resting beside tablet */}
          <path
            d="M 271.2 181.4 C 266.8 190.4, 261.8 199.8, 257.6 207.2 L 253.8 211.8 L 253.4 205.4 C 257.4 198, 262.4 188.6, 266.8 179.6 C 267.6 178.2, 269.2 178, 270.4 178.8 C 271.4 179.5, 271.8 180.4, 271.2 181.4 Z"
            fill={paper}
            strokeWidth="1.4"
          />
          <path d="M 263.4 194.2 L 266.4 195.8" strokeWidth="1.15" />
        </g>
          </g>
        </g>

        {/* Unmasked window veil + crisp ink frame for the monitor's rounded square portal */}
        {enableWindowCutout && (
          <g
            transform="translate(180 125) scale(1.1) translate(-180 -125)"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path
              ref={windowVeilRef}
              data-testid="other-world-window-veil"
              d={MONITOR_WINDOW_PATH}
              fill={paper}
              stroke="none"
            />
            <path
              data-testid="other-world-window-frame"
              d={MONITOR_WINDOW_PATH}
              fill="none"
              stroke={ink}
              strokeWidth="1.5"
            />
          </g>
        )}
      </g>

      {/* World-locked typography zooming in lockstep with the desk illustration */}
      {showSceneText && (
        <g ref={sceneTextRef} data-testid="other-world-scene-text">
          {compactLayout ? (
            <>
              <text
                x="180"
                y="-76"
                textAnchor="middle"
                fill={ink}
                fontFamily={fontFamily}
                fontSize="40"
                fontWeight="600"
                letterSpacing="-1.3"
                data-testid="other-world-mobile-heading"
              >
                {OTHER_WORLD_COPY.leftLine1} {OTHER_WORLD_COPY.rightLine1}
              </text>
              <text
                x="180"
                y="-34"
                textAnchor="middle"
                fill={ink}
                fontFamily={fontFamily}
                fontSize="40"
                fontWeight="600"
                letterSpacing="-1.3"
              >
                {OTHER_WORLD_COPY.leftLine2} {OTHER_WORLD_COPY.rightLine2}
              </text>

              <text
                x="180"
                y="274"
                textAnchor="middle"
                fill={subtleInk}
                fontFamily={fontFamily}
                fontSize="15"
                fontWeight="500"
                letterSpacing="-0.12"
                data-testid="other-world-subtitles"
              >
                {`${OTHER_WORLD_COPY.leftSubtitle} ${OTHER_WORLD_COPY.rightSubtitle}`}
              </text>
            </>
          ) : (
            <>
              <g data-testid="other-world-left-text">
                <text
                  x="8"
                  y="108"
                  textAnchor="end"
                  fill={ink}
                  fontFamily={fontFamily}
                  fontSize="86"
                  fontWeight="600"
                  letterSpacing="-2.8"
                >
                  {OTHER_WORLD_COPY.leftLine1}
                </text>
                <text
                  x="8"
                  y="188"
                  textAnchor="end"
                  fill={ink}
                  fontFamily={fontFamily}
                  fontSize="86"
                  fontWeight="600"
                  letterSpacing="-2.8"
                >
                  {OTHER_WORLD_COPY.leftLine2}
                </text>
              </g>

              <g data-testid="other-world-right-text">
                <text
                  x="352"
                  y="108"
                  textAnchor="start"
                  fill={ink}
                  fontFamily={fontFamily}
                  fontSize="86"
                  fontWeight="600"
                  letterSpacing="-2.8"
                >
                  {OTHER_WORLD_COPY.rightLine1}
                </text>
                <text
                  x="352"
                  y="188"
                  textAnchor="start"
                  fill={ink}
                  fontFamily={fontFamily}
                  fontSize="86"
                  fontWeight="600"
                  letterSpacing="-2.8"
                >
                  {OTHER_WORLD_COPY.rightLine2}
                </text>
              </g>

              <g data-testid="other-world-subtitles">
                <text
                  x="8"
                  y="226"
                  textAnchor="end"
                  fill={subtleInk}
                  fontFamily={fontFamily}
                  fontSize="15.5"
                  fontWeight="500"
                  letterSpacing="-0.1"
                >
                  {OTHER_WORLD_COPY.leftSubtitle}
                </text>
                <text
                  x="352"
                  y="226"
                  textAnchor="start"
                  fill={subtleInk}
                  fontFamily={fontFamily}
                  fontSize="15.5"
                  fontWeight="500"
                  letterSpacing="-0.1"
                >
                  {OTHER_WORLD_COPY.rightSubtitle}
                </text>
              </g>
            </>
          )}
        </g>
      )}
    </svg>
  );
});
