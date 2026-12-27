/** The logo and colours of everything DayOneKit prints. install.sh repeats the logo; a test keeps the two the same. */
/** The D with a 1 cut out of it: two pixels per character cell, one above the other. */
const LOGO_PIXELS = [
    "#########   ",
    "########### ",
    "#####  #### ",
    "####   #####",
    "###    #####",
    "#####  #####",
    "#####  #####",
    "#####  #####",
    "#####  #####",
    "#####  #### ",
    "########### ",
    "#########   ",
];
export const LOGO = Array.from({ length: LOGO_PIXELS.length / 2 }, (_, row) => [...LOGO_PIXELS[row * 2]].map((top, i) => (top === "#" ? (LOGO_PIXELS[row * 2 + 1][i] === "#" ? "█" : "▀") : LOGO_PIXELS[row * 2 + 1][i] === "#" ? "▄" : " ")).join(""));
export const TAGLINE = "One shared setup for every AI coding agent";
const SHADES = {
    accent: ["91;140;255", 69, 36],
    good: ["52;190;120", 78, 32],
    caution: ["217;164;65", 179, 33],
    bad: ["240;98;98", 203, 31],
};
/** Light to deep, one per logo row, like a morning sky. */
const LOGO_SHADES = [
    ["138;172;255", 111, 36],
    ["120;159;255", 111, 36],
    ["103;147;255", 69, 36],
    ["87;134;250", 69, 36],
    ["72;121;243", 69, 36],
    ["58;108;235", 63, 36],
];
/** The painters for this terminal; with `useColor` off they leave text as it is. */
export function palette(env, useColor) {
    const depth = /^(truecolor|24bit)$/i.test(env.COLORTERM ?? "") ? 0 : /256/.test(env.TERM ?? "") ? 1 : 2;
    const wrap = (code) => (text) => (useColor ? `\u001b[${code}m${text}\u001b[0m` : text);
    const shade = ([rgb, indexed, basic]) => wrap(depth === 0 ? `38;2;${rgb}` : depth === 1 ? `38;5;${indexed}` : String(basic));
    return {
        accent: shade(SHADES.accent),
        good: shade(SHADES.good),
        caution: shade(SHADES.caution),
        bad: shade(SHADES.bad),
        dim: wrap("2"),
        bold: wrap("1"),
        inverse: wrap("7"),
        logo: LOGO.map((row, i) => shade(LOGO_SHADES[i])(row)),
    };
}
