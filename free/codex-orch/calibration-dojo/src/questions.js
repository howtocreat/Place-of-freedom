(function (root) {
  "use strict";

  const categories = Object.freeze(["Science","Technology","History","Geography","Economics & Math","Everyday Quantities"]);

  // Source links are opened only when the reader chooses to follow a citation.
  const questions = [
    {"id":"venus-spin","category":"Science","mode":"binary","prompt":"Venus takes longer to rotate once on its axis than to orbit the Sun.","answer":true,"explanation":"Venus rotates once in about 243 Earth days and orbits in about 225. Sunrise to sunrise is about 117 Earth days because Venus rotates backward.","source":{"label":"NASA · Venus Facts","url":"https://science.nasa.gov/venus/facts/"}},

    {"id":"saturn-density","category":"Science","mode":"binary","prompt":"Saturn’s average density is greater than that of liquid water at room temperature.","answer":false,"explanation":"Saturn averages about 687 kg/m³, while room-temperature water is close to 1,000 kg/m³.","source":{"label":"NASA Goddard · Planetary Fact Sheet","url":"https://nssdc.gsfc.nasa.gov/planetary/factsheet/"}},

    {"id":"mercury-sunrise","category":"Science","mode":"binary","prompt":"On Mercury, one sunrise-to-sunrise day lasts about two Mercury years.","answer":true,"explanation":"Mercury orbits the Sun in about 88 Earth days. Its rotation and orbit put consecutive solar days about 176 Earth days apart.","source":{"label":"NASA · Mercury Facts","url":"https://science.nasa.gov/mercury/facts/"}},

    {"id":"moon-spin","category":"Science","mode":"binary","prompt":"The Moon keeps nearly the same face toward Earth because it never rotates on its own axis.","answer":false,"explanation":"The Moon does rotate. One turn takes roughly the same time as one orbit, so roughly the same hemisphere faces Earth.","source":{"label":"NASA · Moon Facts","url":"https://science.nasa.gov/moon/facts/"}},

    {"id":"earth-air","category":"Science","mode":"binary","prompt":"Dry air near Earth’s surface contains more nitrogen than oxygen by volume.","answer":true,"explanation":"Dry air is about 78% nitrogen and 21% oxygen by volume. Argon and trace gases make up most of the remainder.","source":{"label":"NASA · Earth Facts","url":"https://science.nasa.gov/earth/facts/"}},

    {"id":"moon-distance","category":"Science","mode":"interval","prompt":"What is the average distance from Earth to the Moon?","answer":384400,"unit":"km","explanation":"NASA gives an average distance of about 384,400 km. The instantaneous distance changes over the Moon’s elliptical orbit.","source":{"label":"NASA · Moon Facts","url":"https://science.nasa.gov/moon/facts/"}},

    {"id":"mars-gravity","category":"Science","mode":"interval","prompt":"What is the approximate surface gravity on Mars?","answer":3.7,"unit":"m/s²","explanation":"NASA lists about 3.7 m/s², roughly 38% of standard gravity on Earth.","source":{"label":"NASA Goddard · Planetary Fact Sheet","url":"https://nssdc.gsfc.nasa.gov/planetary/factsheet/"}},

    {"id":"absolute-zero","category":"Science","mode":"interval","prompt":"What is absolute zero on the Celsius scale?","answer":-273.15,"unit":"°C","explanation":"Zero kelvin corresponds to exactly −273.15 °C under the definition of the Celsius scale.","source":{"label":"NIST · Kelvin Introduction","url":"https://www.nist.gov/si-redefinition/kelvin-introduction"}},

    {"id":"fresh-water","category":"Science","mode":"interval","prompt":"What percentage of all Earth’s water is freshwater, using the USGS estimate?","answer":2.5,"unit":"%","explanation":"The USGS rounds the freshwater share to 2.5%. Most freshwater is stored in glaciers, ice caps, and underground.","source":{"label":"USGS · Where Is Earth’s Water?","url":"https://www.usgs.gov/water-science-school/science/where-earths-water"}},

    {"id":"light-speed","category":"Science","mode":"interval","prompt":"How fast does light travel in a vacuum, in kilometers per second?","answer":299792.458,"unit":"km/s","explanation":"The speed of light is fixed at exactly 299,792,458 m/s. Dividing by 1,000 gives the value in km/s.","source":{"label":"NIST · Fundamental Physical Constants","url":"https://physics.nist.gov/cuu/pdf/wallet_2022.pdf"}},

    {"id":"first-website","category":"Technology","mode":"binary","prompt":"The first website was hosted on a NeXT computer at CERN.","answer":true,"explanation":"Tim Berners-Lee hosted the first website on his NeXT machine. The site documented the World Wide Web project itself.","source":{"label":"CERN · Where the Web Was Born","url":"https://home.cern/science/computing/the-birth-of-the-web/where-web-was-born"}},

    {"id":"ipv6-width","category":"Technology","mode":"binary","prompt":"An IPv6 address has exactly 64 bits.","answer":false,"explanation":"IPv6 addresses are 128 bits long. A /64 prefix uses only the first half of the address.","source":{"label":"RFC Editor · RFC 8200","url":"https://www.rfc-editor.org/rfc/rfc8200"}},

    {"id":"utf8-width","category":"Technology","mode":"binary","prompt":"Every Unicode code point representable in UTF-8 takes exactly two bytes.","answer":false,"explanation":"The encoding uses one to four bytes per Unicode scalar value. ASCII characters still occupy one byte each.","source":{"label":"RFC Editor · RFC 3629","url":"https://www.rfc-editor.org/rfc/rfc3629"}},

    {"id":"qr-origin","category":"Technology","mode":"binary","prompt":"QR Code was originally developed by a Japanese company.","answer":true,"explanation":"DENSO WAVE introduced QR Code in 1994. The design grew out of the need to scan more information quickly in manufacturing.","source":{"label":"DENSO WAVE · History of QR Code","url":"https://www.qrcode.com/en/history/"}},

    {"id":"uuid-digits","category":"Technology","mode":"binary","prompt":"The standard hyphenated text representation of a UUID contains 32 hexadecimal digits.","answer":true,"explanation":"The digit groups have lengths 8, 4, 4, 4, and 12. Each digit encodes four bits, for 128 bits in total.","source":{"label":"RFC Editor · RFC 9562","url":"https://www.rfc-editor.org/rfc/rfc9562"}},

    {"id":"4004-transistors","category":"Technology","mode":"interval","prompt":"How many transistors were on Intel’s original 4004 microprocessor?","answer":2300,"unit":"transistors","explanation":"Intel’s 1971 chip had about 2,300 transistors. It was developed for a family of Busicom calculators.","source":{"label":"Intel · The 4004","url":"https://www.intel.com/pressroom/archive/releases/2001/20011115corp_a.htm"}},

    {"id":"qr-largest","category":"Technology","mode":"interval","prompt":"How many modules wide is a standard Version 40 QR Code, excluding its quiet zone?","answer":177,"unit":"modules","explanation":"Version 1 starts at 21 modules per side. Each step adds four, so Version 40 is 21 + 39 × 4 modules wide.","source":{"label":"DENSO WAVE · QR Code Versions","url":"https://www.qrcode.com/en/about/version.html"}},

    {"id":"base64-bits","category":"Technology","mode":"interval","prompt":"How many bits of data does one non-padding Base64 symbol represent?","answer":6,"unit":"bits","explanation":"The alphabet has 64 symbols, which is 2⁶. A full block of 24 input bits becomes four symbols.","source":{"label":"RFC Editor · RFC 4648, §4","url":"https://www.rfc-editor.org/rfc/rfc4648#section-4"}},

    {"id":"png-signature","category":"Technology","mode":"interval","prompt":"How many bytes are in the fixed file signature at the start of a PNG?","answer":8,"unit":"bytes","explanation":"PNG starts with eight signature bytes before its first data chunk. The signature helps identify the format and catch transfer errors.","source":{"label":"W3C · PNG File Structure","url":"https://www.w3.org/TR/PNG-Structure.html"}},

    {"id":"ethernet-mac","category":"Technology","mode":"interval","prompt":"How many bits are in a conventional Ethernet MAC address (EUI-48)?","answer":48,"unit":"bits","explanation":"An EUI-48 is six octets. It is commonly displayed as six pairs of hex digits.","source":{"label":"RFC Editor · RFC 7042, §2","url":"https://www.rfc-editor.org/rfc/rfc7042#section-2"}},

    {"id":"jikji-first","category":"History","mode":"binary","prompt":"Gutenberg’s Bible predates the surviving Korean book Jikji printed with movable metal type.","answer":false,"explanation":"Jikji was printed in 1377. Gutenberg’s Bible followed in the mid-1450s, roughly three-quarters of a century later.","source":{"label":"UNESCO · Jikji, Memory of the World","url":"https://www.unesco.org/en/memory-world/baegun-hwasang-chorok-buljo-jikji-simche-yojeol-volii-second-volume-anthology-great-buddhist-priests"}},

    {"id":"declaration-signed","category":"History","mode":"binary","prompt":"Most signers of the U.S. Declaration of Independence signed the engrossed parchment on July 4, 1776.","answer":false,"explanation":"Congress adopted the Declaration on July 4. Most delegates signed the engrossed parchment on August 2.","source":{"label":"U.S. National Archives · Declaration of Independence","url":"https://www.archives.gov/milestone-documents/declaration-of-independence"}},

    {"id":"apollo-eight","category":"History","mode":"binary","prompt":"Apollo 8 took humans into lunar orbit without landing on the Moon.","answer":true,"explanation":"Frank Borman, Jim Lovell, and William Anders orbited the Moon in December 1968. Apollo 11 made the first crewed lunar landing the next year.","source":{"label":"NASA · Apollo 8 Mission Details","url":"https://www.nasa.gov/missions/apollo/apollo-8-mission-details/"}},

    {"id":"great-wall","category":"History","mode":"binary","prompt":"Construction of the Great Wall continued under the Ming dynasty.","answer":true,"explanation":"The walls were built and rebuilt over many centuries. The Ming dynasty, from 1368 to 1644, was one of the major building periods.","source":{"label":"UNESCO · The Great Wall","url":"https://whc.unesco.org/en/list/438/"}},

    {"id":"panama-first","category":"History","mode":"binary","prompt":"The United States was the first country to begin building a canal across Panama.","answer":false,"explanation":"A French effort began work in the 1880s and failed. The United States took over the project in 1904.","source":{"label":"Panama Canal Authority · The French Canal Construction","url":"https://pancanal.com/en/the-french-canal-construction/"}},

    {"id":"liberty-dedicated","category":"History","mode":"interval","prompt":"In what year was the Statue of Liberty dedicated in New York Harbor?","answer":1886,"unit":"CE","explanation":"The dedication took place on October 28, 1886. The statue had been shipped from France in pieces.","source":{"label":"U.S. National Park Service · Statue of Liberty Facts","url":"https://www.nps.gov/stli/learn/statue-of-liberty-facts.htm"}},

    {"id":"apollo-eleven-hours","category":"History","mode":"interval","prompt":"How many hours elapsed from Apollo 11 liftoff to splashdown?","answer":195.31,"unit":"hours","explanation":"NASA records 195 hours, 18 minutes, and 35 seconds, or approximately 195.31 hours.","source":{"label":"NASA · Apollo 11 Mission Overview","url":"https://www.nasa.gov/missions/apollo/apollo-11-mission-overview/"}},

    {"id":"magna-carta","category":"History","mode":"interval","prompt":"In what year was the original Magna Carta agreed at Runnymede?","answer":1215,"unit":"CE","explanation":"King John agreed to the charter at Runnymede in June 1215. Several later versions were issued.","source":{"label":"UK Parliament · Magna Carta","url":"https://www.parliament.uk/magnacarta/"}},

    {"id":"louisiana-price","category":"History","mode":"interval","prompt":"What was the total agreed price for the Louisiana Purchase, in millions of U.S. dollars at the time?","answer":15,"unit":"million USD","explanation":"The United States agreed to pay $15 million, including the settlement of certain claims, for the territory in 1803.","source":{"label":"U.S. National Archives · Louisiana Purchase Treaty","url":"https://www.archives.gov/milestone-documents/louisiana-purchase-treaty"}},

    {"id":"panama-open","category":"History","mode":"interval","prompt":"In what year did the Panama Canal officially open to traffic?","answer":1914,"unit":"CE","explanation":"The steamship Ancon made the official inaugural transit on August 15, 1914.","source":{"label":"Panama Canal Authority · Panama Canal Turns 90","url":"https://pancanal.com/en/panama-canal-turns-90/"}},

    {"id":"antarctic-desert","category":"Geography","mode":"binary","prompt":"Antarctica is classified as a desert because much of it receives very little precipitation.","answer":true,"explanation":"A desert can be cold. Antarctica’s interior is especially dry, even though ice accumulated there over long periods.","source":{"label":"NASA · Antarctica FAQ","url":"https://www.nasa.gov/frequently-asked-questions-about-antarctica/"}},

    {"id":"pacific-area","category":"Geography","mode":"binary","prompt":"The Pacific Ocean covers less area than all of Earth’s land combined.","answer":false,"explanation":"NOAA puts the Pacific at more than 60 million square miles, larger than all the land on Earth combined.","source":{"label":"NOAA · How Big Is the Pacific Ocean?","url":"https://oceanexplorer.noaa.gov/ocean-fact/pacific-size/"}},

    {"id":"ocean-average","category":"Geography","mode":"binary","prompt":"The global ocean’s average depth exceeds 5 km.","answer":false,"explanation":"NOAA’s estimate is about 3.68 km. Trenches can be far deeper than the average seafloor.","source":{"label":"NOAA · How Deep Is the Ocean?","url":"https://oceanservice.noaa.gov/facts/oceandepth.html"}},

    {"id":"greenland-ice","category":"Geography","mode":"binary","prompt":"More than half of Greenland’s total area is covered by ice.","answer":true,"explanation":"Statistics Greenland puts the ice-covered area at roughly four-fifths of the island’s total area.","source":{"label":"Statistics Greenland · Greenland in Figures 2026","url":"https://stat.gl/publ/EN/GF/2026/pdf/Greenland%20in%20Figures%202026.pdf#page=34"}},

    {"id":"baikal-continents","category":"Geography","mode":"binary","prompt":"Lake Baikal, the world’s deepest lake, lies in the Southern Hemisphere.","answer":false,"explanation":"Baikal lies in Siberia, north of the equator. UNESCO identifies it as the world’s deepest lake.","source":{"label":"UNESCO · Lake Baikal","url":"https://whc.unesco.org/en/list/754/"}},

    {"id":"challenger-deep","category":"Geography","mode":"interval","prompt":"According to NOAA’s published estimate, how deep is the Challenger Deep?","answer":10935,"unit":"m","explanation":"NOAA gives approximately 10,935 m below sea level for the deepest known point, in the Mariana Trench.","source":{"label":"NOAA · How Deep Is the Ocean?","url":"https://oceanservice.noaa.gov/facts/oceandepth.html"}},

    {"id":"everest-height","category":"Geography","mode":"interval","prompt":"What height for Mount Everest did Nepal and China jointly announce in 2020?","answer":8848.86,"unit":"m","explanation":"The two countries announced 8,848.86 m above sea level, including the summit snow cap.","source":{"label":"Nepal Ministry of Foreign Affairs · Bulletin, December 2020","url":"https://giwmscdnone.gov.np/media/pdf_upload/Bulletin-Vol-5-Issue-3_hm5g1x7.pdf#page=2"}},

    {"id":"greenland-area","category":"Geography","mode":"interval","prompt":"What is Greenland’s total area, including its ice sheet, in millions of square kilometers?","answer":2.166086,"unit":"million km²","explanation":"Statistics Greenland lists 2,166,086 km², or about 2.17 million km².","source":{"label":"Statistics Greenland · Greenland in Figures 2026","url":"https://stat.gl/publ/EN/GF/2026/pdf/Greenland%20in%20Figures%202026.pdf#page=34"}},

    {"id":"machu-elevation","category":"Geography","mode":"interval","prompt":"At about what elevation does UNESCO describe Machu Picchu as sitting?","answer":2430,"unit":"m","explanation":"UNESCO places the site at about 2,430 m above sea level on an Andean ridge.","source":{"label":"UNESCO · Historic Sanctuary of Machu Picchu","url":"https://whc.unesco.org/en/list/274/"}},

    {"id":"baikal-volume","category":"Geography","mode":"interval","prompt":"About what percentage of the world’s unfrozen freshwater reserve does UNESCO attribute to Lake Baikal?","answer":20,"unit":"%","explanation":"UNESCO attributes about one fifth of the world’s unfrozen freshwater reserve to this lake.","source":{"label":"UNESCO · Lake Baikal","url":"https://whc.unesco.org/en/list/754/"}},

    {"id":"price-recovery","category":"Economics & Math","mode":"binary","prompt":"A price that falls by 50% and then rises by 50% returns to its original level.","answer":false,"explanation":"The second percentage uses a smaller base. Starting at 100 gives 50 after the drop and 75 after the rise.","source":{"label":"Derivation · Multiply the successive price factors"}},

    {"id":"fed-target","category":"Economics & Math","mode":"binary","prompt":"In January 2012, the U.S. Federal Reserve formally set a 2% longer-run inflation goal measured by the PCE price index.","answer":true,"explanation":"The FOMC’s statement specified a 2% annual change in the personal consumption expenditures price index.","source":{"label":"Federal Reserve · Longer-Run Goals Timeline","url":"https://www.federalreserve.gov/monetarypolicy/timeline-statement-on-longer-run-goals-and-monetary-policy-strategy.htm"}},

    {"id":"birthday-size","category":"Economics & Math","mode":"binary","prompt":"With independent, equally likely birthdays on 365 dates, a group of 23 people has a greater than 50% chance of sharing a birthday.","answer":true,"explanation":"The probability that all 23 birthdays differ is about 49.27%, leaving about 50.73% for at least one match.","source":{"label":"Derivation · Multiply the probabilities of successive distinct birthdays"}},

    {"id":"dice-seven","category":"Economics & Math","mode":"binary","prompt":"With two fair six-sided dice, a sum of 7 and a sum of 8 are equally likely.","answer":false,"explanation":"Six ordered rolls sum to 7. Only five sum to 8, because the roll that would pair a 1 with a 7 is unavailable.","source":{"label":"Derivation · Enumerate the 36 equally likely ordered die pairs"}},

    {"id":"monty-switch","category":"Economics & Math","mode":"binary","prompt":"In the standard three-door Monty Hall game, always switching wins more often than always staying.","answer":true,"explanation":"The host knows where the prize is, always opens a losing unchosen door, and always offers a switch. Switching wins on the two-thirds of plays where the initial choice was wrong.","source":{"label":"Derivation · Switching wins exactly when the first choice was wrong"}},

    {"id":"compound-growth","category":"Economics & Math","mode":"interval","prompt":"What percentage gain does 7% annual growth produce after ten years of compounding?","answer":96.7151,"unit":"%","explanation":"The ending value is 1.07¹⁰ times the starting value, for a gain of about 96.72%.","source":{"label":"Formula · Compound growth, initial value × (1 + rate)ⁿ"}},

    {"id":"double-sixes","category":"Economics & Math","mode":"interval","prompt":"What is the percentage chance that two independent fair six-sided dice both show six?","answer":2.777778,"unit":"%","explanation":"Both rolls must be six, so multiply 1/6 by 1/6. That is 1/36, or about 2.78%.","source":{"label":"Derivation · Enumerate the 36 equally likely ordered die pairs"}},

    {"id":"odds-nine","category":"Economics & Math","mode":"interval","prompt":"If the odds in favor of an event are 7 to 3, what percentage probability does that imply?","answer":70,"unit":"%","explanation":"Seven favorable cases out of ten equally weighted cases give a probability of 70%.","source":{"label":"Derivation · Convert odds a:b to a / (a + b)"}},

    {"id":"test-positive","category":"Economics & Math","mode":"interval","prompt":"A trait occurs in 1% of people. A test catches 90% of carriers and flags 5% of non-carriers. What percentage of flagged people have the trait?","answer":15.384615,"unit":"%","explanation":"Per 1,000 people, expect 9 flagged carriers and 49.5 flagged non-carriers. The share is 9 divided by 58.5.","source":{"label":"Derivation · Bayes’ rule applied to counts in a group of 1,000"}},

    {"id":"pairs-24","category":"Economics & Math","mode":"interval","prompt":"How many unique two-person pairs can be formed from a group of 24 people?","answer":276,"unit":"pairs","explanation":"There are 24 × 23 ordered pairs. Each unordered pair was counted twice, so divide by 2.","source":{"label":"Derivation · Divide n(n−1) by the two orders of each pair"}},

    {"id":"nickel-quarter","category":"Everyday Quantities","mode":"binary","prompt":"A standard U.S. nickel weighs more than a standard clad quarter.","answer":false,"explanation":"The U.S. Mint lists the nickel at 5.000 g and the clad quarter at 5.670 g.","source":{"label":"U.S. Mint · Coin Specifications","url":"https://www.usmint.gov/learn/coins-and-medals/circulating-coins/coin-specifications"}},

    {"id":"nautical-mile","category":"Everyday Quantities","mode":"binary","prompt":"One international nautical mile is longer than one international statute mile.","answer":true,"explanation":"The nautical mile is exactly 1,852 m. The statute mile is 1,609.344 m.","source":{"label":"NIST · Guide to the SI, Chapter 5","url":"https://www.nist.gov/pml/special-publication-811/nist-guide-si-chapter-5-units-outside-si"}},

    {"id":"tablespoon","category":"Everyday Quantities","mode":"binary","prompt":"A U.S. customary tablespoon holds more than 10 milliliters.","answer":true,"explanation":"NIST’s kitchen conversion rounds one U.S. tablespoon to about 15 mL.","source":{"label":"NIST · U.S. Customary Measures to Metric","url":"https://www.nist.gov/pml/owm/metric-si/unit-conversion/approximate-conversions-us-customary-measures-metric"}},

    {"id":"opening-chess","category":"Everyday Quantities","mode":"binary","prompt":"White has more than 20 legal opening moves in standard chess.","answer":false,"explanation":"The eight pawns offer 16 choices and the knights offer four. The rest of the pieces are blocked.","source":{"label":"FIDE · Laws of Chess","url":"https://handbook.fide.com/chapter/E012023"}},

    {"id":"leap-century","category":"Everyday Quantities","mode":"binary","prompt":"In the Gregorian calendar, 2100 is a leap year.","answer":false,"explanation":"A century year must be divisible by 400 to have a leap day. The year 2000 qualified and 2100 does not.","source":{"label":"U.S. Naval Observatory · Leap Years","url":"https://aa.usno.navy.mil/faq/leap_years"}},

    {"id":"gallon-liters","category":"Everyday Quantities","mode":"interval","prompt":"How many liters are in one U.S. liquid gallon?","answer":3.785411784,"unit":"L","explanation":"A U.S. liquid gallon is 231 cubic inches. With an inch equal to exactly 2.54 cm, that is 3.785411784 L.","source":{"label":"NIST · Handbook 130, Section VI","url":"https://www.nist.gov/system/files/documents/2025/12/23/2026_HB130-VI_NCWM_Policy-20251215.pdf#page=14"}},

    {"id":"marathon-distance","category":"Everyday Quantities","mode":"interval","prompt":"How long is a standard marathon?","answer":42.195,"unit":"km","explanation":"World Athletics sets the marathon distance at 42 km and 195 m.","source":{"label":"World Athletics · Marathon","url":"https://worldathletics.org/disciplines/road-running-event/marathon"}},

    {"id":"a4-long-edge","category":"Everyday Quantities","mode":"interval","prompt":"How long is the longer edge of a standard A4 sheet?","answer":297,"unit":"mm","explanation":"A4 is nominally 210 mm by 297 mm.","source":{"label":"Hampshire County Council · Paper Sizes","url":"https://www.hants.gov.uk/hampshire-services/hantsprint/hantsprint-shop/paper-sizes"}},

    {"id":"yard-length","category":"Everyday Quantities","mode":"interval","prompt":"How long is one international yard in centimeters?","answer":91.44,"unit":"cm","explanation":"A yard is 36 inches. Each is defined as exactly 2.54 cm.","source":{"label":"NIST · SI Units: Length","url":"https://www.nist.gov/pml/owm/si-units-length"}},

    {"id":"dime-weight","category":"Everyday Quantities","mode":"interval","prompt":"How much does a standard modern U.S. clad dime weigh?","answer":2.268,"unit":"g","explanation":"The U.S. Mint specifies 2.268 g for the copper-nickel clad dime.","source":{"label":"U.S. Mint · Coin Specifications","url":"https://www.usmint.gov/learn/coins-and-medals/circulating-coins/coin-specifications"}}
  ].map((question) => Object.freeze({ ...question, source: Object.freeze(question.source) }));

  const bank = Object.freeze({ categories, questions: Object.freeze(questions) });
  if (typeof module === "object" && module.exports) module.exports = bank;
  else root.DojoQuestions = bank;
})(globalThis);
