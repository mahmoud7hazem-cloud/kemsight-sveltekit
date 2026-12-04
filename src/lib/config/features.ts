/**
 * Feature flags for future updates (Phase 2).
 * Flip individual flags to `true` when ready to expose them in navigation and layout.
 */
export const features = {
	/** Floating 3D Bot Ankh Amon guide dock */
	botAnkhAmonGuide: false,
	/** "Ask Bot Ankh Amon" (/chat) link in menu & footer */
	askBotAnkhAmonNav: false,
	/** "Hieroglyph recognition" (/hieroglyphs) link in menu & footer */
	hieroglyphsNav: false
} as const;
