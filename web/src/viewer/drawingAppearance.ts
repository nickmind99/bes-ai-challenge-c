/** BES Drawings final neutral workspace palette. Challenge layers retain distinct inks. */
export type Theme='dark'|'light';
export const drawingPalettes={
 dark:{background:0x10151d,paper:0x10151d,sheetBorder:0x64748b,viewportBorder:0x475569,host:0xd5dce4,link:0x64afd8,existing:0xf3bf50,generated:0x49bd89,anchorHandle:0x60a5fa,elbowHandle:0xf0a84b,handleBorder:0x10151d},
 light:{background:0xe9edf2,paper:0xffffff,sheetBorder:0x64748b,viewportBorder:0x475569,host:0x000000,link:0x357ba7,existing:0xa86d00,generated:0x18804f,anchorHandle:0x2563eb,elbowHandle:0xd97706,handleBorder:0xffffff},
} as const;
export type DrawingPalette=(typeof drawingPalettes)[Theme];
export type Layer='host'|'link'|'existing'|'generated';
export type Layers=Record<Layer,boolean>;
