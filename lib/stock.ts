// Sample photos for the marketing site and the example timeline.
// All from Unsplash under the free Unsplash License (no attribution required; credited in the footer anyway).
export const STOCK = {
  babyScale: "1680554739046-2b46bca9851e", // Nationaal Archief
  motherBaby: "1686488592694-9a574a37b0ca", // Annie Spratt
  firstCar: "1680181479925-f944ab8687df", // Annie Spratt
  youngSuit: "1693811124675-5cb934b527a3", // Annie Spratt
  weddingCouple: "1764438740052-43095acfe41a", // Kevin Feller
  weddingDance: "1583504386975-0c074131a0b4", // Boston Public Library
  hardwareInside: "1765744893064-dce3184289ef", // Artem Korolev
  hardwareFront: "1784847684790-48143d36566e", // Naturalist Boat
  grandpaReading: "1758612897150-210b2a72b275", // Vitaly Gariev
  grandpaTable: "1687253958545-615bed0aa462", // Annie Spratt
  birthdayCake: "1556889852-b272e8743b42", // Annie Spratt
  photoBasket: "1784722237830-076dacaef6a6", // Harry Borrett
  photoChest: "1453828423292-392a660a502f", // Roman Kraft
  grandmaHug: "1593100126453-19b562a800c1", // Ekaterina Shakharova
  newborn: "1773243086679-20c427d28092", // Olivia Anne Snyder
  dogPark: "1760305140552-e0f768b8ccd9", // Martin Baron
  corgi: "1763718170991-baa67106743b", // Alvan Nee
  coupleBalloons: "1530789253388-582c481c54b0", // Mesut Kaya
  friends: "1582298538104-fe2e74c27f59", // Toa Heftiba
  framedPortrait: "1777661272653-de99ccbc14ba", // Jonah Townsley
} as const;

export function stock(id: string, w: number, h?: number, faces = false) {
  const size = h ? `&w=${w}&h=${h}&fit=crop${faces ? "&crop=faces" : ""}` : `&w=${w}`;
  return `https://images.unsplash.com/photo-${id}?auto=format&q=75${size}`;
}
