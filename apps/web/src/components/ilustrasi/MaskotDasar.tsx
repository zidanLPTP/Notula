import type { ReactNode } from 'react';

export type EkspresiMaskot =
  | 'senang'
  | 'bingung'
  | 'curiga'
  | 'panik'
  | 'lelah'
  | 'tidur'
  | 'bosan'
  | 'fokus'
  | 'lega';

interface PropsMaskotUtuh {
  x?: number;
  y?: number;
  skala?: number;
  balik?: boolean;
  ekspresi?: EkspresiMaskot;
  keringat?: boolean;
  sembunyikanKakiDepan?: boolean;
  propertiKepala?: ReactNode;
  propertiTangan?: ReactNode;
}

/**
 * Maskot Shiro duduk utuh mengikuti anatomi maskot-shiro.svg
 * (badan gempal duduk, kaki belakang + garis jari, kaki depan, ekor melingkar, telinga kanan hitam).
 */
export function ShiroUtuh({
  x = 0,
  y = 0,
  skala = 1,
  balik = false,
  ekspresi = 'senang',
  keringat = false,
  sembunyikanKakiDepan = false,
  propertiKepala,
  propertiTangan,
}: PropsMaskotUtuh) {
  const skalaX = balik ? -skala : skala;

  return (
    <g transform={`translate(${x}, ${y}) scale(${skalaX}, ${skala})`}>
      <g transform="translate(-122, -110)">
        {/* Ekor melingkar khas Shiro */}
        <path
          d="M88 164 C55 168 36 148 40 122 C43 106 59 102 65 112 C70 121 57 129 60 141 C63 151 74 152 88 149 Z"
          fill="var(--maskot-bulu)"
          stroke="var(--maskot-tinta)"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />

        {/* Badan duduk gempal */}
        <path
          d="M82 152 C80 128 96 112 122 112 C148 112 164 128 162 154 C160 176 144 182 122 182 C100 182 84 176 82 152 Z"
          fill="var(--maskot-bulu)"
          stroke="var(--maskot-tinta)"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />

        {/* Kaki belakang + garis jari */}
        <g>
          <ellipse
            cx="89"
            cy="176"
            rx="11"
            ry="6"
            fill="var(--maskot-bulu)"
            stroke="var(--maskot-tinta)"
            strokeWidth="2.2"
          />
          <line
            x1="84"
            y1="176.5"
            x2="84"
            y2="180"
            stroke="var(--maskot-tinta)"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <line
            x1="88.5"
            y1="177.2"
            x2="88.5"
            y2="180.8"
            stroke="var(--maskot-tinta)"
            strokeWidth="1.5"
            strokeLinecap="round"
          />

          <ellipse
            cx="155"
            cy="176"
            rx="11"
            ry="6"
            fill="var(--maskot-bulu)"
            stroke="var(--maskot-tinta)"
            strokeWidth="2.2"
          />
          <line
            x1="155.5"
            y1="177.2"
            x2="155.5"
            y2="180.8"
            stroke="var(--maskot-tinta)"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <line
            x1="160"
            y1="176.5"
            x2="160"
            y2="180"
            stroke="var(--maskot-tinta)"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </g>

        {/* Kaki depan + garis jari */}
        {!sembunyikanKakiDepan && (
          <g>
            <path
              d="M101 144 C99.5 157 100.5 169 102.5 177 C103.5 186 117.5 186 118.5 177 C119.5 169 119 159 117 151"
              fill="var(--maskot-bulu)"
              stroke="var(--maskot-tinta)"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <line
              x1="108.5"
              y1="178.5"
              x2="108.5"
              y2="182.2"
              stroke="var(--maskot-tinta)"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <line
              x1="112.5"
              y1="178.5"
              x2="112.5"
              y2="182.2"
              stroke="var(--maskot-tinta)"
              strokeWidth="1.5"
              strokeLinecap="round"
            />

            <path
              d="M143 144 C144.5 157 143.5 169 141.5 177 C140.5 186 126.5 186 125.5 177 C124.5 169 125 159 127 151"
              fill="var(--maskot-bulu)"
              stroke="var(--maskot-tinta)"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <line
              x1="131.5"
              y1="178.5"
              x2="131.5"
              y2="182.2"
              stroke="var(--maskot-tinta)"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <line
              x1="135.5"
              y1="178.5"
              x2="135.5"
              y2="182.2"
              stroke="var(--maskot-tinta)"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </g>
        )}

        {/* Telinga kiri putih & telinga kanan hitam */}
        <path
          d="M79 68 L74 28 C73.5 22 79 20 84 24 L108 48 Z"
          fill="var(--maskot-bulu)"
          stroke="var(--maskot-tinta)"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <path d="M84 61 L80 35 C80 32 83 31 86 33 L100 47 Z" fill="var(--maskot-pipi)" />
        <path
          d="M136 48 L160 24 C165 20 170.5 22 170 28 L165 68 Z"
          fill="var(--maskot-kuro)"
          stroke="var(--maskot-rim)"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />

        {/* Kepala bulat */}
        <path
          d="M69 86 C69 55 92 43 122 43 C152 43 175 55 175 86 C175 112 155 123 122 123 C89 123 69 112 69 86 Z"
          fill="var(--maskot-bulu)"
          stroke="var(--maskot-tinta)"
          strokeWidth="2.5"
        />

        {/* Pipi merona */}
        <ellipse cx="88" cy="96" rx="9" ry="5" fill="var(--maskot-pipi)" />
        <ellipse cx="156" cy="96" rx="9" ry="5" fill="var(--maskot-pipi)" />

        {/* Mata sesuai ekspresi */}
        {ekspresi === 'tidur' || ekspresi === 'lega' ? (
          <g stroke="var(--maskot-tinta)" strokeWidth="2.4" strokeLinecap="round" fill="none">
            <path d="M95 85 Q102 90 109 85" />
            <path d="M137 85 Q144 90 151 85" />
          </g>
        ) : ekspresi === 'panik' ? (
          <g stroke="var(--maskot-tinta)" strokeWidth="2.5" strokeLinecap="round" fill="none">
            <path d="M95 79 L107 85 L95 91" />
            <path d="M151 79 L139 85 L151 91" />
          </g>
        ) : ekspresi === 'bosan' ? (
          <g>
            <line
              x1="93"
              y1="82"
              x2="111"
              y2="82"
              stroke="var(--maskot-tinta)"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path
              d="M96 82 A6 6 0 0 0 108 82 Z"
              fill="var(--maskot-tinta)"
            />
            <line
              x1="135"
              y1="82"
              x2="153"
              y2="82"
              stroke="var(--maskot-tinta)"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path
              d="M138 82 A6 6 0 0 0 150 82 Z"
              fill="var(--maskot-tinta)"
            />
          </g>
        ) : ekspresi === 'fokus' ? (
          <g>
            <ellipse cx="102" cy="85" rx="7.5" ry="4.5" fill="var(--maskot-tinta)" />
            <circle cx="104.5" cy="84" r="2" fill="var(--maskot-bulu)" />
            <ellipse cx="144" cy="85" rx="7.5" ry="4.5" fill="var(--maskot-tinta)" />
            <circle cx="146.5" cy="84" r="2" fill="var(--maskot-bulu)" />
          </g>
        ) : ekspresi === 'senang' ? (
          <g stroke="var(--maskot-tinta)" strokeWidth="2.6" strokeLinecap="round" fill="none">
            <path d="M95 87 Q102 78 109 87" />
            <path d="M137 87 Q144 78 151 87" />
          </g>
        ) : (
          <g>
            <circle cx="102" cy="85" r="7.5" fill="var(--maskot-tinta)" />
            <circle cx="104.5" cy="82.5" r="2.6" fill="var(--maskot-bulu)" />
            <circle cx="100" cy="88" r="1.2" fill="var(--maskot-bulu)" />

            <circle cx="144" cy="85" r="7.5" fill="var(--maskot-tinta)" />
            <circle cx="146.5" cy="82.5" r="2.6" fill="var(--maskot-bulu)" />
            <circle cx="142" cy="88" r="1.2" fill="var(--maskot-bulu)" />
            {ekspresi === 'bingung' && (
              <>
                <path
                  d="M94 72 Q102 68 109 73"
                  fill="none"
                  stroke="var(--maskot-tinta)"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                />
                <path
                  d="M137 74 L151 71"
                  fill="none"
                  stroke="var(--maskot-tinta)"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                />
              </>
            )}
          </g>
        )}

        {/* Hidung & mulut */}
        <path
          d="M119.5 92 Q123 90.5 126.5 92 Q126 95.5 123 96.5 Q120 95.5 119.5 92 Z"
          fill="var(--maskot-tinta)"
        />
        {ekspresi === 'bingung' || ekspresi === 'bosan' ? (
          <path
            d="M116 103 Q123 99 130 103"
            fill="none"
            stroke="var(--maskot-tinta)"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        ) : ekspresi === 'panik' ? (
          <ellipse
            cx="123"
            cy="104"
            rx="4.8"
            ry="5.5"
            fill="var(--maskot-pipi)"
            stroke="var(--maskot-tinta)"
            strokeWidth="2.1"
          />
        ) : (
          <path
            d="M113 100 Q118 106.5 123 99 Q128 106.5 133 100"
            fill="none"
            stroke="var(--maskot-tinta)"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        )}

        {/* Tetes keringat */}
        {keringat && (
          <path
            d="M166 56 C166 56 172 65 172 69 A6 6 0 0 1 160 69 C160 65 166 56 166 56 Z"
            fill="var(--info-soft)"
            stroke="var(--maskot-tinta)"
            strokeWidth="1.9"
          />
        )}

        {/* Kumis */}
        <path
          d="M62 87 L76 89 M60 95 L75 95 M170 89 L184 87 M171 95 L186 95"
          stroke="var(--maskot-tinta)"
          strokeWidth="1.9"
          strokeLinecap="round"
        />

        {propertiKepala}
        {propertiTangan}
      </g>
    </g>
  );
}

/**
 * Maskot Kuro duduk utuh mengikuti anatomi maskot-kuro.svg
 * (badan gempal duduk hitam, jari kaki putih, ekor melengkung, rim kontras mode gelap, taring kecil).
 */
export function KuroUtuh({
  x = 0,
  y = 0,
  skala = 1,
  balik = false,
  ekspresi = 'curiga',
  keringat = false,
  sembunyikanKakiDepan = false,
  propertiKepala,
  propertiTangan,
}: PropsMaskotUtuh) {
  const skalaX = balik ? -skala : skala;

  return (
    <g transform={`translate(${x}, ${y}) scale(${skalaX}, ${skala})`}>
      <g transform="translate(-132, -110)">
        {/* Ekor melengkung kanan */}
        <path
          d="M162 162 C198 164 214 142 204 118 C199 106 189 106 189 114"
          fill="none"
          stroke="var(--maskot-rim)"
          strokeWidth="16"
          strokeLinecap="round"
        />
        <path
          d="M162 162 C198 164 214 142 204 118 C199 106 189 106 189 114"
          fill="none"
          stroke="var(--maskot-kuro)"
          strokeWidth="12.5"
          strokeLinecap="round"
        />

        {/* Badan duduk gempal */}
        <path
          d="M92 152 C90 128 106 112 132 112 C158 112 174 128 172 154 C170 176 154 182 132 182 C110 182 94 176 92 152 Z"
          fill="var(--maskot-kuro)"
          stroke="var(--maskot-rim)"
          strokeWidth="2.2"
        />

        {/* Kaki belakang + garis jari putih */}
        <g>
          <ellipse
            cx="99"
            cy="176"
            rx="11"
            ry="6"
            fill="var(--maskot-kuro)"
            stroke="var(--maskot-rim)"
            strokeWidth="1.8"
          />
          <line
            x1="94"
            y1="176.5"
            x2="94"
            y2="180"
            stroke="var(--maskot-bulu)"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <line
            x1="98.5"
            y1="177.2"
            x2="98.5"
            y2="180.8"
            stroke="var(--maskot-bulu)"
            strokeWidth="1.5"
            strokeLinecap="round"
          />

          <ellipse
            cx="165"
            cy="176"
            rx="11"
            ry="6"
            fill="var(--maskot-kuro)"
            stroke="var(--maskot-rim)"
            strokeWidth="1.8"
          />
          <line
            x1="165.5"
            y1="177.2"
            x2="165.5"
            y2="180.8"
            stroke="var(--maskot-bulu)"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <line
            x1="170"
            y1="176.5"
            x2="170"
            y2="180"
            stroke="var(--maskot-bulu)"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </g>

        {/* Kaki depan + garis jari */}
        {!sembunyikanKakiDepan && (
          <g>
            <path
              d="M111 144 C109.5 157 110.5 169 112.5 177 C113.5 186 127.5 186 128.5 177 C129.5 169 129 159 127 151 Z"
              fill="var(--maskot-kuro)"
            />
            <path
              d="M111.5 150 C110.4 159 111.2 169 112.9 176.5"
              fill="none"
              stroke="var(--maskot-bulu)"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <path
              d="M127.4 153 C128.5 161 128.8 169 128.1 176.5"
              fill="none"
              stroke="var(--maskot-bulu)"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <line
              x1="118.5"
              y1="178.5"
              x2="118.5"
              y2="182.2"
              stroke="var(--maskot-bulu)"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <line
              x1="122.5"
              y1="178.5"
              x2="122.5"
              y2="182.2"
              stroke="var(--maskot-bulu)"
              strokeWidth="1.5"
              strokeLinecap="round"
            />

            <path
              d="M153 144 C154.5 157 153.5 169 151.5 177 C150.5 186 136.5 186 135.5 177 C134.5 169 135 159 137 151 Z"
              fill="var(--maskot-kuro)"
            />
            <path
              d="M152.5 150 C153.6 159 152.8 169 151.1 176.5"
              fill="none"
              stroke="var(--maskot-bulu)"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <path
              d="M136.6 153 C135.5 161 135.2 169 135.9 176.5"
              fill="none"
              stroke="var(--maskot-bulu)"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <line
              x1="141.5"
              y1="178.5"
              x2="141.5"
              y2="182.2"
              stroke="var(--maskot-bulu)"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <line
              x1="145.5"
              y1="178.5"
              x2="145.5"
              y2="182.2"
              stroke="var(--maskot-bulu)"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </g>
        )}

        {/* Telinga kiri & kanan */}
        <path
          d="M88 68 L83 27 C82.5 21 88 19 93 23 L118 47 Z"
          fill="var(--maskot-kuro)"
          stroke="var(--maskot-rim)"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <path d="M92 59 L89 35 C89 32 91.5 31 94 33 L109 47 Z" fill="var(--maskot-kuro-telinga)" />
        <path
          d="M146 47 L171 23 C176 19 181.5 21 181 27 L176 68 Z"
          fill="var(--maskot-kuro)"
          stroke="var(--maskot-rim)"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <path d="M155 47 L170 33 C172.5 31 175 32 175 35 L172 59 Z" fill="var(--maskot-kuro-telinga)" />

        {/* Kepala bulat */}
        <path
          d="M79 86 C79 55 102 43 132 43 C162 43 185 55 185 86 C185 112 165 123 132 123 C99 123 79 112 79 86 Z"
          fill="var(--maskot-kuro)"
          stroke="var(--maskot-rim)"
          strokeWidth="2.2"
        />

        {/* Alis & Mata sesuai ekspresi */}
        {ekspresi === 'tidur' || ekspresi === 'lega' ? (
          <g stroke="var(--maskot-bulu)" strokeWidth="2.4" strokeLinecap="round" fill="none">
            <path d="M102 84 Q110 89 118 84" />
            <path d="M143 84 Q151 89 159 84" />
          </g>
        ) : ekspresi === 'panik' ? (
          <g stroke="var(--maskot-bulu)" strokeWidth="2.5" strokeLinecap="round" fill="none">
            <path d="M103 77 L116 83 L103 89" />
            <path d="M159 77 L146 83 L159 89" />
          </g>
        ) : ekspresi === 'senang' ? (
          <g stroke="var(--maskot-bulu)" strokeWidth="2.6" strokeLinecap="round" fill="none">
            <path d="M102 86 Q110 77 118 86" />
            <path d="M143 86 Q151 77 159 86" />
          </g>
        ) : (
          <g>
            {/* Alis asimetris khas Kuro */}
            <path
              d="M102 68 L119 72"
              fill="none"
              stroke="var(--maskot-bulu)"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path
              d={ekspresi === 'curiga' ? 'M141 72 L158 68' : 'M141 72 Q151 64 160 69'}
              fill="none"
              stroke="var(--maskot-bulu)"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <circle cx="110" cy="83" r="8.2" fill="var(--maskot-bulu)" />
            <circle
              cx="107"
              cy="83.6"
              r={ekspresi === 'curiga' ? 3.2 : 4}
              fill="var(--maskot-tinta)"
            />
            <circle cx="108.6" cy="81.6" r="1.4" fill="var(--maskot-bulu)" />

            <circle cx="151" cy="83" r="8.2" fill="var(--maskot-bulu)" />
            <circle
              cx="148"
              cy="83.6"
              r={ekspresi === 'curiga' ? 3.2 : 4}
              fill="var(--maskot-tinta)"
            />
            <circle cx="149.6" cy="81.6" r="1.4" fill="var(--maskot-bulu)" />

            {/* Kelopak mata menyipit saat curiga */}
            {ekspresi === 'curiga' && (
              <>
                <rect x="100" y="73" width="20" height="6.5" fill="var(--maskot-kuro)" />
                <rect x="141" y="73" width="20" height="6.5" fill="var(--maskot-kuro)" />
              </>
            )}
          </g>
        )}

        {/* Hidung & mulut + taring / lidah lelah */}
        <path
          d="M127.5 92.5 Q130.5 90.8 133.5 92.5 Q132.5 95.5 130.5 96.2 Q128.5 95.5 127.5 92.5 Z"
          fill="var(--maskot-bulu)"
        />
        {ekspresi === 'lelah' ? (
          <g>
            <path
              d="M119 101 Q130.5 104 142 101"
              fill="none"
              stroke="var(--maskot-bulu)"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            {/* Lidah kecil menjulur */}
            <path
              d="M132 103 C132 112 141 112 141 103 Z"
              fill="var(--maskot-pipi)"
              stroke="var(--maskot-bulu)"
              strokeWidth="1.5"
            />
          </g>
        ) : ekspresi === 'tidur' ? (
          <path
            d="M124 102 Q130.5 106 137 102"
            fill="none"
            stroke="var(--maskot-bulu)"
            strokeWidth="2"
            strokeLinecap="round"
          />
        ) : (
          <g>
            <path
              d="M116.5 98.5 C127 109 141 106 149 98"
              fill="none"
              stroke="var(--maskot-bulu)"
              strokeWidth="2.3"
              strokeLinecap="round"
            />
            <path d="M123.5 102.5 L126.2 108.5 L129.5 103.5 Z" fill="var(--maskot-bulu)" />
          </g>
        )}

        {/* Tetes keringat */}
        {keringat && (
          <path
            d="M174 56 C174 56 180 65 180 69 A6 6 0 0 1 168 69 C168 65 174 56 174 56 Z"
            fill="var(--info-soft)"
            stroke="var(--maskot-rim)"
            strokeWidth="1.8"
          />
        )}

        {/* Kumis */}
        <path
          d="M64 87 L80 88 M62 95 L79 95 M184 88 L200 87 M185 95 L202 95"
          stroke="var(--maskot-rim)"
          strokeWidth="1.9"
          strokeLinecap="round"
        />

        {propertiKepala}
        {propertiTangan}
      </g>
    </g>
  );
}
