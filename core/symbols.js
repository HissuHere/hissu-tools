const group = (title, text) => ({title, items: text.split('|').map(s => {
    const i = s.indexOf(' ');
    return [s.slice(0, i), s.slice(i + 1)];
})});

export const SYMBOLS = [
    group('Punctuation', '— em dash|– en dash|… ellipsis|• bullet|· middle dot|“ left quote|” right quote|‘ left single quote|’ right single quote|« left angle quote|» right angle quote|¿ inverted question|¡ inverted exclamation|§ section|¶ paragraph|† dagger|‡ double dagger|© copyright|® registered|™ trademark|° degree'),
    group('Money', '$ dollar|€ euro|£ pound|¥ yen yuan|₹ indian rupee|₨ rupee|₩ won|₽ ruble|₺ lira|₱ peso|฿ baht|₫ dong|₪ shekel|₦ naira|₿ bitcoin|¢ cent'),
    group('Maths', '+ plus|− minus|× times multiply|÷ divide|= equals|≠ not equal|≈ about|≤ less or equal|≥ greater or equal|± plus minus|√ square root|∞ infinity|∑ sum|∏ product|∫ integral|π pi|µ micro|∂ partial|∆ delta|‰ per mille|½ half|¼ quarter|¾ three quarters|² squared|³ cubed'),
    group('Arrows', '← left arrow|→ right arrow|↑ up arrow|↓ down arrow|↔ left right arrow|↕ up down arrow|⇐ double left|⇒ double right implies|⇔ double both|↩ return|↪ forward|➜ heavy arrow'),
    group('Marks', '✓ check tick|✔ heavy check|✗ cross|✘ heavy cross|★ star|☆ empty star|♥ heart|♦ diamond|♣ club|♠ spade|● circle|○ empty circle|■ square|□ empty square|▲ triangle|▼ down triangle|⌘ command|⌥ option|⇧ shift|⏎ enter|⌫ backspace'),
];
