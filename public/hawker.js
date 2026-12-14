import * as T from './coast/vendor/three.module.min.js'
import { art, clamp, mix, oval, tau } from './canvas.js'

const destinations = [
  'Kopi O',
  'The whirlpool',
  'Old Airport Road',
  'Marina Bay',
  'Singapore',
  'Beyond',
]
const lens = 1.12
const magnification = 5.6
const random = (a, b) => mix(a, b, Math.random())

function printPlate(photo) {
  const plate = document.createElement('canvas')
  plate.width = photo.width
  plate.height = photo.height
  const c = plate.getContext('2d')
  c.drawImage(photo, 0, 0)
  return c
}

// Restore the sunlit aisle from the adjacent foliage and floor. The last
// diner's knee faces the table, hidden by the row of stools in front.
function seatedDiner(c) {
  c.save()
  c.clip(new Path2D('M1110 765 Q1110 782 1103 784 L1103 824 Q1122 838 1134 826 L1122 767 Z'))
  c.drawImage(art.hawker, 1123, 765, 24, 37, 1103, 765, 25, 37)
  c.drawImage(art.hawker, 1134, 802, 31, 30, 1103, 802, 31, 30)
  c.restore()

  c.save()
  c.filter = 'blur(0.85px)'
  oval(c, 1099, 827, 17, 3, '#783e1d42')
  oval(c, 1101, 825, 14, 1.8, '#783e1d6b')
  c.fillStyle = '#50301e'
  c.fillRect(1103, 786, 4, 37)
  oval(c, 1105, 822, 4, 2, '#553224')
  oval(c, 1102, 785, 10, 3, '#773a21')
  oval(c, 1105, 783, 7, 1, '#ffc47d')
  c.restore()

  // Turn the calf and foot in under the seat, behind the nearer stool.
  c.save()
  c.clip(new Path2D('M1094 788 H1104 V826 H1096 L1094 820 Z'))
  c.translate(1104, 788)
  c.scale(-0.7, 1)
  c.drawImage(art.hawker, 1106, 788, 22, 38, 0, 0, 22, 38)
  c.restore()
}

function noodleBowl(c) {
  // Clear the old chopstick ends and continue the far wrist and bowl
  // behind the strands. Keep the knuckles in front of the bamboo shafts.
  c.save()
  c.clip(new Path2D(`
    M388 927 H412 V941 Q400 943 388 947 Z
    M417 964 Q421 982 392 997 V1015 H425 V964 Z
  `))
  c.drawImage(art.hawker, 376, 926, 12, 24, 388, 926, 25, 24)
  c.drawImage(art.hawker, 427, 963, 10, 30, 392, 963, 34, 35)
  c.drawImage(art.hawker, 372, 1001, 17, 13, 392, 998, 34, 17)
  c.restore()

  c.save()
  c.lineCap = 'round'
  const shafts = new Path2D('M369 919 L445 965 M363 931 L445 969')
  c.lineWidth = 4.5
  c.strokeStyle = '#3b190ec4'
  c.stroke(shafts)
  c.lineWidth = 3
  c.strokeStyle = '#a9632e'
  c.stroke(shafts)
  c.save()
  c.translate(0, -1)
  c.lineWidth = 1.25
  c.strokeStyle = '#ffda98'
  c.stroke(shafts)
  c.restore()
  c.save()
  c.clip(new Path2D('M390 949 Q421 935 417 950 Q424 951 420 960 H395 Z'))
  c.drawImage(art.hawker, 390, 940, 34, 21, 390, 940, 34, 21)
  c.restore()
  // Drape the original noodles into the bowl from a single pinch.
  c.save()
  c.clip(new Path2D('M437 966 Q433 998 406 1014 L431 1012 Q442 987 443 966 Z'))
  c.transform(1, 0, -0.43, 1, 440, 965)
  c.drawImage(art.hawker, 396, 994, 20, 17, -15, 0, 32, 50)
  c.restore()
  for (let i = 0; i < 7; i++) {
    const x = 436 + i
    const wave = Math.sin(i * 4) * 6
    c.beginPath()
    c.moveTo(x - 4, 976 + wave)
    c.bezierCurveTo(x - 4, 960, x + 4, 960, x + 1, 974)
    c.bezierCurveTo(x + wave, 996, 407 + i * 5, 1001 + wave, 399 + i * 5, 1012)
    c.lineWidth = 2.5
    c.strokeStyle = '#783e12'
    c.stroke()
    c.lineWidth = 1.4
    c.strokeStyle = i % 2 ? '#b8701b' : '#f7bb48'
    c.stroke()
  }
  c.restore()
}

// Paint the lightboxes in plate space. Trace the large Chinese lettering
// explicitly so the signs work offline even without CJK system fonts.
function stallSigns() {
  const c = printPlate(art.hawker)
  const bird = 'M14 1L12 4M14 7L16 9M7 17H17M10 4H19L18 11L16 10M10 4V13H20L19 20L16 19'
  const glyphs = {
    鸡: 'M1 5H7Q6 14 1 18M1 8L7 15' + bird,
    鸭: 'M1 3H7V13H1ZM1 8H7M4 3V20' + bird,
    饭: 'M4 1L1 8M3 5H8L6 9M4 9V19L8 15M19 1L11 4Q11 16 8 20M11 8H19Q17 16 12 20M12 8Q14 16 20 20',
    天: 'M4 3H17M1 9H20M10 3Q11 15 1 20M11 9Q14 17 20 20',
    云: 'M4 3H17M1 9H20M10 9L3 18L17 16M14 13L19 19',
    吞: 'M4 3H17M1 7H20M10 3Q10 10 1 13M12 7Q15 11 20 12M5 13H16V20H5Z',
    面: 'M1 2H20M10 2L8 7M2 7H19V19H2ZM7 7V19M14 7V19M7 11H14M7 15H14',
  }
  function strip(x, y, slope, width, height, label, base, glow, ink) {
    c.setTransform(1, slope, slope > 0 ? -0.16 : 0.16, 1, x, y)
    const light = c.createLinearGradient(0, 0, width, 0)
    light.addColorStop(0, base)
    light.addColorStop(0.54, glow)
    light.addColorStop(1, base)
    c.fillStyle = light
    c.fillRect(0, 0, width, height)
    c.lineJoin = c.lineCap = 'round'
    if (glyphs[label[0]]) {
      c.scale(width / (24 * label.length), height / 26)
      c.translate(1, 2)
      for (const letter of label) {
        const strokes = new Path2D(glyphs[letter])
        c.strokeStyle = glow
        c.lineWidth = 3.2
        c.stroke(strokes)
        c.strokeStyle = ink
        c.lineWidth = 1.9
        c.stroke(strokes)
        c.translate(24, 0)
      }
    } else {
      c.font = 'bold 30px sans-serif'
      c.translate(width / 2, height * 0.84)
      c.scale((width - 6) / c.measureText(label).width, height / 32)
      c.textAlign = 'center'
      c.strokeStyle = glow
      c.lineWidth = 3
      c.strokeText(label, 0, 0)
      c.fillStyle = ink
      c.fillText(label, 0, 0)
    }
  }
  strip(-24, -45, 0.555, 297, 111, '天天面', '#764221', '#94562c', '#202326')
  strip(0, 73, 0.51, 257, 54, 'TIAN TIAN', '#8d522f', '#a26a40', '#562217')
  strip(0, 143, 0.417, 248, 70, 'FISHBALL NOODLES', '#8d522f', '#a26a40', '#241a1b')
  strip(452, 256, 0.5, 69, 70, '鸡饭', '#ffb356', '#ffda94', '#ba421c')
  strip(408, 351, 0.39, 131, 32, 'CHICKEN RICE', '#f8b562', '#ffcc80', '#46425b')
  strip(623, 355, 0.53, 91, 62, '云吞面', '#ebcf9e', '#ffefcc', '#b7582f')
  strip(618, 425, 0.44, 85, 33, 'WANTON MEE', '#ecd3a4', '#fff0d3', '#694131')
  strip(1641, 412, -0.48, 64, 44, 'SATAY', '#efca84', '#fff3bc', '#a33918')
  strip(1648, 455, -0.43, 64, 23, 'GRILL', '#efca84', '#fff3bc', '#644131')
  strip(1817, 259, -0.56, 151, 87, '鸭饭', '#ffb452', '#ffda91', '#ae3316')
  strip(1829, 339, -0.46, 146, 40, 'AH BOON', '#ffbf65', '#ffdd96', '#b03818')
  strip(1825, 379, -0.4, 163, 33, 'ROAST DUCK RICE', '#ffbf65', '#ffdd96', '#48333a')
  return c.canvas
}

// Project the breakfast onto a low table. Lift just the rim and coffee out
// of the overhead plate so the cup has depth in the eye-level aisle shot.
function breakfastTable() {
  const c = document.createElement('canvas').getContext('2d')
  c.canvas.width = 2304
  c.canvas.height = 900
  c.translate(1152, 0)
  const edge = new Path2D('M-1152 159 Q0 -101 1152 159 V900 H-1152 Z')
  c.clip(edge)
  // Foreshorten the place setting as a unit. Continue the tabletop beyond
  // the saucer on either side instead of stretching its near lip.
  c.drawImage(art.kopi, 0, 0, 2304, 176, -1152, 28, 2304, 246)
  c.drawImage(art.kopi, 0, 176, 2304, 938, -1152, 274, 2304, 402)
  c.drawImage(art.kopi, 0, 1114, 2304, 172, -1152, 676, 2304, 224)
  c.lineWidth = 54
  c.strokeStyle = '#35231a'
  c.stroke(edge)
  c.lineWidth = 26
  c.strokeStyle = '#ffdf9c'
  c.stroke(edge)

  // Carry the pair of green enamel bands around the elliptical rim.
  c.save()
  c.translate(0, 475)
  c.scale(1, 0.43)
  oval(c, 14, 64, 470, 466, '#160d08a6')
  oval(c, 0, 23, 462, 465, '#855834')
  const saucer = c.createLinearGradient(-420, -150, 390, 190)
  saucer.addColorStop(0, '#ffedbd')
  saucer.addColorStop(0.35, '#ffdfa8')
  saucer.addColorStop(0.72, '#a37c52')
  saucer.addColorStop(1, '#674126')
  oval(c, 0, 0, 466, 466, saucer)
  oval(c, 0, 0, 450, 450, '#23472c')
  oval(c, 0, 0, 426, 426, saucer)
  oval(c, 0, 0, 410, 410, '#285033')
  oval(c, 0, 0, 397, 397, saucer)
  const well = c.createRadialGradient(0, 0, 228, 0, 0, 386)
  well.addColorStop(0, '#391905df')
  well.addColorStop(0.6, '#6230178c')
  well.addColorStop(1, '#fff1ca00')
  oval(c, 0, 0, 388, 388, well)
  c.restore()
  oval(c, 24, 502, 294, 127, '#30170c99')
  const handle = c.createLinearGradient(354, 245, 394, 456)
  handle.addColorStop(0, '#fff0be')
  handle.addColorStop(0.21, '#c78b4c')
  handle.addColorStop(0.65, '#91603c')
  handle.addColorStop(1, '#58371f')
  c.lineWidth = 46
  c.strokeStyle = handle
  c.stroke(new Path2D('M299 279 C517 205 438 462 247 474'))
  c.lineWidth = 9
  c.strokeStyle = '#ffedc1b3'
  c.stroke(new Path2D('M331 255 Q426 232 435 310'))
  const glaze = c.createLinearGradient(-330, 0, 315, 0)
  glaze.addColorStop(0, '#d89d59')
  glaze.addColorStop(0.13, '#fff3c4')
  glaze.addColorStop(0.4, '#dcc093')
  glaze.addColorStop(0.84, '#865438')
  glaze.addColorStop(1, '#c59257')
  const bowl = new Path2D('M-330 244 Q-317 605 0 602 Q317 605 330 244 Z')
  c.fillStyle = glaze
  c.fill(bowl)
  const bounce = c.createLinearGradient(0, 390, 0, 606)
  bounce.addColorStop(0, '#fff3cd00')
  bounce.addColorStop(0.83, '#51240964')
  bounce.addColorStop(1, '#ffcd8761')
  c.fillStyle = bounce
  c.fill(bowl)
  c.strokeStyle = '#fff6cfbb'
  c.lineWidth = 13
  c.stroke(new Path2D('M-289 349 Q-281 438 -227 485'))
  c.beginPath()
  c.ellipse(0, 244, 330, 130, 0, 0, tau)
  c.clip()
  c.drawImage(art.kopi, 819, 315, 660, 662, -330, 114, 660, 260)
  return c.canvas
}

// Share one texture for the portrait extensions. The wider orbital shot
// needs twice as much headroom as the table and Marina Bay.
function portraitSurround() {
  const c = document.createElement('canvas').getContext('2d')
  c.canvas.width = 1152
  c.canvas.height = 8 * 448
  // Four registered panels extend the table and bay above and below the frame.
  c.drawImage(art.kopiPortrait, 0, 0)
  // Carry the star field into the upper sky and bank into moonlit cloud
  // below Batam. Feather the coast away before the edge of the negative.
  c.translate(0, 4 * 448)
  // destination-in clears pixels outside its source, including earlier rows.
  c.beginPath()
  c.rect(0, 0, 1152, 1792)
  c.clip()
  c.fillStyle = '#03070e'
  c.fillRect(0, 0, 1152, 1792)
  c.globalAlpha = 0.34
  c.drawImage(art.kopiGalaxy, 0, 0, 488, 394, 0, 0, 1152, 896)
  for (let i = 0; i < 560; i++) {
    const r = random(0.26, 0.93)
    c.globalAlpha = random(0.17, 0.85)
    oval(c, random(0, 1152), random(0, 810), r, r, i % 3 ? '#d3efff' : '#ffdda8')
  }
  c.globalAlpha = 0.55
  c.drawImage(art.strait, 479, 240, 523, 116, 0, 896, 1152, 896)
  c.globalAlpha = 1
  const haze = c.createLinearGradient(0, 896, 0, 1792)
  haze.addColorStop(0, '#00151f')
  haze.addColorStop(0.17, '#00202d77')
  haze.addColorStop(0.42, '#0c273d22')
  haze.addColorStop(1, '#050c19')
  c.fillStyle = haze
  c.fillRect(0, 896, 1152, 896)
  c.globalCompositeOperation = 'destination-in'
  const fade = c.createLinearGradient(0, 804, 0, 988)
  fade.addColorStop(0, '#000')
  fade.addColorStop(0.5, '#0000')
  fade.addColorStop(1, '#000')
  c.fillStyle = fade
  c.fillRect(0, 0, 1152, 1792)
  return c.canvas
}

// Extend the roof into shadow and bring the breakfast table back into the
// foreground. This gives the vertical camera room to see both rows of signs.
const padding = 768
const aisleHeight = 1286 + 2 * padding
function hawkerPlate() {
  const plate = document.createElement('canvas')
  plate.width = 2304
  plate.height = aisleHeight
  const c = plate.getContext('2d')
  const stalls = stallSigns()
  c.translate(0, padding)
  c.fillStyle = '#130f0c'
  c.fillRect(0, -padding, plate.width, plate.height)
  c.save()
  // Extend the pitch of the corrugated roof above the first crossbeam.
  // Follow the two skylights and purlins out from the vanishing point.
  c.translate(1152, 0)
  for (const side of [-1, 1]) {
    c.save()
    c.scale(side, 1)
    c.beginPath()
    c.rect(0, -padding, 1152, padding)
    c.clip()
    c.transform(1, 0.4, 0, 1, 0, 0)
    const light = c.createLinearGradient(0, 0, 800, 0)
    light.addColorStop(0, '#594332')
    light.addColorStop(0.3, '#36291f')
    light.addColorStop(1, '#0c0d0b')
    c.fillStyle = light
    c.fillRect(0, -1280, 1152, 1280)
    for (let y = 0; y > -1280; y -= 6) {
      c.fillStyle = '#05090ed1'
      c.fillRect(0, y, 1152, 2.5)
      c.fillStyle = '#ffe7be15'
      c.fillRect(0, y + 3, 1152, 1)
    }
    c.restore()
    c.save()
    c.scale(side, 1)
    c.fillStyle = '#0c1010'
    c.fill(new Path2D(`
      M0 0 H15 L36 -768 H0 Z M144 0 H171 L410 -768 H347 Z
      M343 0 H365 L877 -768 H824 Z M0 -224 L700 56 V25 L0 -255 Z
    `))
    c.fillStyle = '#ffc88566'
    c.fill(new Path2D('M140 0 H145 L350 -768 H336 Z M7 0 H10 L19 -768 H14 Z'))
    c.restore()
  }
  c.drawImage(stalls, 741, 158, 280, 23, -1152, -30, 2304, 30)
  c.restore()
  const shade = c.createLinearGradient(0, 0, 0, -padding)
  shade.addColorStop(0, '#180f0800')
  shade.addColorStop(0.4, '#100d0c98')
  shade.addColorStop(1, '#070708')
  c.fillStyle = shade
  c.fillRect(0, -padding, plate.width, padding)
  c.drawImage(stalls, 0, 0)
  seatedDiner(c)
  noodleBowl(c)
  addressSign(c)
  const sun = c.createRadialGradient(1152, 542, 58, 1152, 542, 347)
  sun.addColorStop(0, '#bc62274d')
  sun.addColorStop(1, '#b95e2000')
  c.fillStyle = sun
  c.fillRect(793, 188, 720, 710)
  c.filter = 'blur(5px)'
  c.drawImage(breakfastTable(), 0, 1160)
  return plate
}

function addressSign(c) {
  // Brass hangers disappear into the roof behind the enamel address plate.
  c.save()
  c.translate(1152, 398)
  for (const x of [-164, 164]) {
    c.fillStyle = '#180f0a'
    c.fillRect(x - 2, -104, 4, 77)
    c.fillRect(x - 6, -108, 12, 6)
    c.fillRect(x - 5, -39, 10, 13)
    c.fillStyle = '#bd8d5c99'
    c.fillRect(x, -102, 1, 73)
    c.fillRect(x - 3, -38, 6, 1)
  }
  const sign = new Path2D()
  sign.roundRect(-195, -32, 390, 64, 7)
  c.shadowColor = '#1c0909b8'
  c.shadowBlur = 8
  c.shadowOffsetY = 4
  c.fillStyle = '#120e0b'
  c.fill(sign)
  c.shadowColor = 'transparent'
  const lip = c.createLinearGradient(0, -32, 0, 32)
  lip.addColorStop(0, '#ac825c')
  lip.addColorStop(0.1, '#503324')
  lip.addColorStop(0.92, '#211511')
  lip.addColorStop(1, '#ebad64')
  c.strokeStyle = lip
  c.lineWidth = 5
  c.stroke(sign)
  const enamel = c.createLinearGradient(-23, -32, -11, 32)
  enamel.addColorStop(0, '#0a201e')
  enamel.addColorStop(0.1, '#214c48')
  enamel.addColorStop(0.55, '#103a34')
  enamel.addColorStop(0.59, '#0a302c')
  enamel.addColorStop(0.92, '#092924')
  enamel.addColorStop(1, '#4d5339')
  c.fillStyle = enamel
  c.fill(sign)
  c.strokeStyle = c.fillStyle = '#ffebbc'
  c.lineWidth = 2
  c.beginPath()
  c.roundRect(-189, -26, 378, 52, 3)
  c.stroke()
  c.fillRect(-112, -26, 2, 52)
  for (const x of [-181, 181]) {
    for (const y of [-18, 18]) {
      oval(c, x, y + 1, 3, 3, '#061918')
      oval(c, x, y, 2.4, 2.4, '#937654')
      oval(c, x, y - 1, 1.8, 0.9, '#fff2c1')
    }
  }
  c.fillStyle = '#fff2ce'
  c.shadowColor = '#081a16'
  c.shadowOffsetY = 1.5
  c.shadowBlur = 1.5
  c.textAlign = 'center'
  c.font = 'bold 44px Sans, sans-serif'
  c.fillText('51', -148, 15)
  c.font = 'bold 30px Sans, sans-serif'
  c.fillText('Old Airport Road', 36, 11, 269)
  c.shadowColor = 'transparent'
  const reflection = c.createLinearGradient(-155, -32, 145, 36)
  reflection.addColorStop(0, '#ffe8ac00')
  reflection.addColorStop(0.28, '#ffedc120')
  reflection.addColorStop(0.36, '#ffedc108')
  reflection.addColorStop(0.93, '#ffedc100')
  reflection.addColorStop(1, '#ffedc116')
  c.fillStyle = reflection
  c.fill(sign)
  c.restore()
}

// Finish the distant waterfront in the gap between the Flyer and the
// western hotel tower. Work on a copy local to the Kopi lens.
function bayPlate() {
  const c = printPlate(art.city)
  // Continue the sunset behind a stepped row of flats.
  c.drawImage(art.city, 837, 569, 12, 55, 795, 569, 51, 55)
  const flats = [
    [807, 592, 22],
    [795, 610, 18],
    [825, 605, 17],
  ]
  for (const [x, y, width] of flats) {
    c.drawImage(art.city, 1012, 601, 22, 62, x, y, width, 654 - y)
    c.fillStyle = '#cd804b29'
    c.fillRect(x, y, width, 654 - y)
    c.fillStyle = '#ffc78765'
    c.fillRect(x + width - 2, y, 1, 654 - y)
  }
  // Stagger the foreground crowns down towards the promenade.
  c.save()
  c.clip(new Path2D(`
    M789 636 Q798 628 803 631 Q810 625 815 632 Q829 629 831 637
    Q838 634 839 640 Q844 639 842 645 Q849 649 845 654
    Q850 659 846 662 Q847 666 841 669 Q846 676 837 678
    Q839 683 833 685 Q836 690 829 694 Q822 704 813 698
    Q810 693 799 693 Q792 685 785 686 L774 673 Q787 659 789 636 Z
  `))
  c.drawImage(art.city, 530, 638, 84, 67, 774, 625, 84, 83)
  const dusk = c.createLinearGradient(0, 632, 0, 692)
  dusk.addColorStop(0, '#ffb87422')
  dusk.addColorStop(1, '#070e1470')
  c.fillStyle = dusk
  c.fillRect(774, 625, 84, 83)
  c.restore()
  // Sunlit cabin glass and navigation lights follow the tilted wheel.
  c.globalCompositeOperation = 'lighter'
  c.shadowBlur = 5
  c.shadowColor = '#ffad55'
  for (let i = 0; i < 28; i++) {
    const angle = (i - 0.5) * tau / 28
    const x = 706 + 79 * Math.cos(angle) + 2 * Math.sin(angle)
    const y = 603 + 102 * Math.sin(angle)
    oval(c, x, y, 2.3, 1, '#ffc681bc', -0.14)
  }
  return c.canvas
}

// Match the incoming and outgoing lenses at each cut. Frame the handle
// and both tips of the SkyPark before accelerating towards the centre.
function framing(id, aspect, phase) {
  if (id === 4) {
    return mix(clamp(1.36 / aspect, 1, 3.42), 1, T.MathUtils.smoothstep(phase, 0.05, 0.67))
  }
  if (id === 0 || id === 3) {
    const width = id === 0 ? 0.94 : 0.81
    return mix(clamp(width / aspect, 1, 2.25), 1, T.MathUtils.smoothstep(phase, 0, 0.63))
  }
  if (id !== 2) return 1
  const portrait = 1 - T.MathUtils.smoothstep(aspect, 0.48, 1.08)
  const dive = T.MathUtils.smoothstep(phase, 0.39, 0.94)
  return mix(1, 2.17 * magnification ** (0.87 * phase), portrait * (1 - dive))
}

// Pin the fine dust to the spiral arms so it rolls and magnifies with the plate.
function starField() {
  const c = printPlate(art.kopiGalaxy)
  const { width, height } = c.canvas
  c.translate(width / 2, height / 2)
  c.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 1800; i++) {
    const angle = i * 2.4
    const r = height * random(0.03, 0.32)
    const size = random(0.28, 0.92)
    const x = Math.cos(angle) * r
    const y = Math.sin(angle) * r
    c.globalAlpha = random(0.21, 0.86) * (1 - T.MathUtils.smoothstep(r / height, 0.17, 0.32))
    oval(c, x, y, size, size, i % 5 ? '#ffde9c' : '#83d6ff')
    if (i % 29 === 0) glint(c, x, y, size * 6)
  }
  return c.canvas
}

// Focus in picture heights, silhouettes traced in the original 2304×1286
// plate coordinates. Push the near plane past the lens independently.
const openings = {
  2: {
    x: 0,
    y: -0.085,
    depth: 0.45,
    trunks: new Path2D(`
      M1159 433 Q1164 478 1152 547 Q1144 573 1150 693 L1163 693
      Q1161 575 1170 515 L1173 433 Z
      M1035 528 L1039 669 H1044 L1041 528 Z
      M1044 531 L1047 665 H1052 L1050 531 Z
      M1056 531 L1055 648 H1062 L1063 531 Z
      M1332 570 L1326 683 H1337 L1339 570 Z
      M1346 569 L1341 674 H1348 L1351 569 Z
    `),
    // Retain the diners and railing in silhouette against Marina Bay.
    path: new Path2D(`
      M934 434 L1378 434 1378 712 Q1366 692 1359 701 Q1355 688 1343 689
      Q1345 669 1334 669 Q1323 669 1326 686 L1318 692 Q1304 689 1303 702
      L1299 717 1291 717 Q1278 692 1260 699 Q1245 690 1232 695
      Q1214 679 1213 705 Q1200 709 1196 729 L1112 729 Q1107 713 1092 710
      Q1092 683 1070 690 L1062 699 Q1048 691 1041 705
      Q1020 693 1000 709 L995 707 Q983 687 973 698
      Q957 688 949 707 L935 697 Z
    `),
  },
  3: {
    x: 0.092,
    y: -0.122,
    depth: 0.92,
    path: new Path2D(`
      M1228 392 L1315 391 1315 396 1307 396 1318 610 1307 610
      1307 614 1305 611 1296 611 1296 616 1290 618 1290 627
      1286 627 1285 621 1269 621 1267 598 Q1258 590 1247 597
      L1246 621 1240 621 1240 618 1237 614 1230 613 Z
    `),
  },
}

// Register both travelling mattes and the palm silhouettes in one RGB crop.
function passageMask() {
  const c = document.createElement('canvas').getContext('2d')
  c.canvas.width = c.canvas.height = 512
  c.fillRect(0, 0, 512, 512)
  c.translate(-896, -350)
  c.fillStyle = '#f00'
  c.fill(openings[2].path)
  c.globalCompositeOperation = 'lighter'
  c.filter = 'blur(1.2px)'
  c.fillStyle = '#0f0'
  c.fill(openings[3].path)
  c.fillStyle = '#00f'
  c.fill(openings[2].trunks)
  return new T.CanvasTexture(c.canvas)
}

// A continuous travelling matte. Both photographs move through the same lens
// at a fixed zoom ratio. Coordinates are in picture heights, with +y down.
const diveShader = /* glsl */ `
  varying vec2 screen;
  uniform sampler2D front, back;
  uniform float aspect, film, phase, scale, ratio, clock, rush;
  uniform int scene, nextScene;
  uniform vec2 tilt;
  uniform sampler2D apertures, surround;
  uniform float approach, pullback;

  mat2 turn(float angle) {
    float s = sin(angle), c = cos(angle);
    return mat2(c,s,-s,c);
  }

  float hash(vec2 p) {
    vec3 q = fract(p.xyx * vec3(.1031,.1030,.0973));
    q += dot(q, q.yzx + 33.33);
    return fract((q.x+q.y)*q.z);
  }

  float noise(vec2 v) {
    vec2 p = floor(v);
    vec2 f = fract(v);
    f = f*f*(3.-2.*f);
    return mix(mix(hash(p),hash(p+vec2(1,0)),f.x),
               mix(hash(p+vec2(0,1)),hash(p+vec2(1)),f.x),f.y);
  }

  // Focus follows the distant end of the aisle and then the slot between
  // towers. Pin each optical axis before bringing in the next shot.
  vec2 target(int id) {
    if (id==2) return vec2(${openings[2].x},${openings[2].y});
    if (id==3) return vec2(${openings[3].x},${openings[3].y});
    if (id==4) return vec2(.033,.044);
    return vec2(0.);
  }

  // Resolve individual panes beyond the plate's native resolution. Each
  // tower narrows towards its base on the left and has a straight east edge.
  vec3 towerGlass(vec3 color, vec2 pixel) {
    float east = pixel.x < 1040. ? 1009. : (pixel.x < 1270. ? 1227. : 1453.);
    float row = pixel.y - 398.;
    float width = 138. - min(10.,row*.05);
    float x = (east-pixel.x)/width;
    if (x<.015 || x>.989 || row<0. || row>307.) return color;
    vec2 unit = vec2(x*26., row/6.4);
    vec2 pane = fract(unit);
    float room = hash(floor(unit)+east);
    float shade = smoothstep(.04,.18,pane.x)*(1.-smoothstep(.85,.98,pane.x))
      * smoothstep(.08,.26,pane.y)*(1.-smoothstep(.72,.94,pane.y));
    float bar = smoothstep(.025,.09,abs(pane.x-.5));
    float reflection = smoothstep(.76,.89,pane.y)*(1.-smoothstep(.89,.99,pane.y));
    float glow = smoothstep(.75,.98,color.r);
    vec3 glass = color*(.87+.13*shade+.05*room);
    glass += vec3(.065,.083,.10)*reflection*(.43+room);
    glass += vec3(1.,.63,.22)*shade*bar*smoothstep(.90,.995,room)*.42;
    return mix(color,glass,(1.-glow)*smoothstep(1.1,2.2,scale));
  }

  vec4 expose(sampler2D photo, int id, vec2 p, float age, float edge) {
    if (id!=scene) p *= pullback;
    float d = length(p);
    float travel = smoothstep(0.,.63,age);
    vec2 focus = target(id)*travel;
    float roll = .014*sin(.9*clock);
    if (id==1 || id==5) roll += .34*age;
    if (id==4) roll -= .12*age;
    p = turn(roll)*p;

    // Offset foreground and background planes at different rates. Positive
    // parallax is strongest on the counter, the aisle walls and the water.
    float near = smoothstep(.05,.55,d);
    if (id==2) near = smoothstep(.05,.55,max(abs(p.x),p.y));
    if (id==3) near = smoothstep(.08,.46,p.y+focus.y);
    p += focus + near*(tilt+vec2(.013*sin(.85*clock),.007*cos(1.3*clock)));
    if (id==2) {
      p *= 1. + .08*near*(.3-travel);
      // Ease the wide end of the aisle into frame before the film runs
      // out. Keep the diners, distant opening and table on the optical axis.
      p.x *= 1. - .10*smoothstep(.34,.91,abs(p.x));
    }

    if (id==0 || id==1 || id==5) {
      float spin = id==0 ? 1.-smoothstep(.11,.211,d) : 1.-smoothstep(.17,.48,d);
      float flow = id==5 ? -.21 : .92;
      p = turn(-spin*(age*flow + .06*sin(18.*d-1.4*clock))) * p;
      if (id!=5) {
        p += spin*.003*vec2(sin(45.*p.y+1.5*clock),cos(27.*p.x-clock));
      }
    }
    float curl = 0.;
    if (id==4 && age>.28) {
      // Pull the actual roads into the nucleus. The outer islands and
      // shipping lanes stay clear of the vortex.
      vec2 delta = p-focus;
      float inward = 1.-smoothstep(.012,.154,length(delta));
      curl = smoothstep(.28,.74,age)*inward*inward;
      p = focus + turn(4.3*curl)*delta;
    }
    if (id==3) {
      // Two crossing fields of short wavelets disturb the sun path without
      // folding the photograph into repeating horizontal bands.
      float water = smoothstep(.18,.37,p.y);
      vec2 swell = p*vec2(39.,146.);
      float chop = noise(swell+vec2(.5,-1.)*clock)-.5;
      float glint = noise(swell*2.17+vec2(-.8,.65)*clock+chop)-.5;
      p += water * vec2(.003*chop+.0018*glint,.0026*chop-.001*glint);
    }
    // Compress the far periphery into the available negative as the iris opens.
    vec2 offset = p / vec2(film,1.);
    if (id==2) offset.y *= 1286./${aisleHeight}.;
    // Keep the sea lanes linear until the lights disappear into cloud.
    vec2 limit = id==4 ? vec2(.45,.49) : vec2(.42);
    if (id==2) limit = vec2(.47,.484);
    vec2 margin = max(vec2(0.),abs(offset)-limit);
    vec2 tail = .497-limit;
    vec2 uv = .5 + sign(offset)*(min(abs(offset),limit) + tail*margin/(margin+tail));
    uv.y = 1. - uv.y;
    vec3 color = texture2D(photo,uv).rgb;
    // Keep all three channels registered on the backlit stall lettering.
    if (id!=2) {
      vec2 split = (uv-.5)*edge*(.0013+.008*rush);
      if (id==4 || id==1) split *= .16;
      color.r = mix(color.r,texture2D(photo,uv+split).r,.68);
      color.b = mix(color.b,texture2D(photo,uv-split).b,.68);
    }
    if (id==3 && id==scene && scale>1.1) {
      color = towerGlass(color,p*1286.+vec2(1152.,643.));
    }
    if (aspect<.94 && (id==0 || id==3) && abs(p.y)>.42) {
      float depth = clamp((abs(p.y)-.42)*643./448.,.003,.997);
      float row = (id==0 ? 0. : 2.) + (p.y<0. ? 1.-depth : 1.+depth);
      vec4 extension = texture2D(surround,vec2(uv.x,1.-row*.125));
      color = mix(color,extension.rgb,extension.a);
    }
    if (id==4 && abs(p.y)>.36) {
      float depth = clamp((abs(p.y)-.36)*643./896.,.001,.999);
      float row = .75 + sign(p.y)*depth*.25;
      vec4 extension = texture2D(surround,vec2(uv.x,1.-row));
      color = mix(color,extension.rgb,extension.a);
    }

    // Backlit vapour sliding across the coffee and the cooking stations.
    if (id==0 || id==2) {
      vec2 v = 8.*p + vec2(.17*clock,.48*clock);
      v.x += .64*sin(2.*v.y+noise(v*2.));
      float steam = smoothstep(.31,.88,noise(v)*.68+.32*noise(2.7*v));
      float zone = id==0 ? 1.-smoothstep(.04,.28,length(p*vec2(1.,.62))) :
        smoothstep(.16,.48,abs(p.x)) * (1.-smoothstep(.04,.34,abs(p.y)));
      if (id==2) {
        // Steam from the foreground cup catches the sun between the palms.
        float cup = length((p-vec2(0.,.47))*vec2(1.55,1.));
        zone += 1.-smoothstep(.05,.23,cup);
        float shaft = (p.x+.02)/max(.05,p.y+.17);
        float rays = noise(vec2(shaft*8.,.17*clock));
        float light = smoothstep(-.14,.04,p.y)*(1.-smoothstep(.09,.49,p.y));
        light *= 1.-smoothstep(.22,1.55,abs(shaft+.33));
        light *= 1.-smoothstep(.18,.47,age);
        color += (1.-color)*vec3(1.,.64,.29)*light*(.04+.31*rays*rays);
      }
      color += (1.-color)*steam*zone*vec3(.21,.19,.15);
    }
    if (id==4) {
      float lights = smoothstep(.45,.99,color.r);
      color += lights*.11*sin(2.8*clock+noise(p*140.)*9.);
      if (curl>.001) {
        // Short tangential trails turn the street lamps into star dust.
        vec2 trail = vec2(p.y-focus.y,p.x-focus.x)*vec2(1./film,1.)*sqrt(curl)*.042;
        float streak = texture2D(photo,uv+trail).g + texture2D(photo,uv+2.*trail).g;
        color += vec3(1.,.57,.24)*smoothstep(.01,.22,curl)*streak*.14;
      }
    }
    float gap = 0.;
    if (id==scene && (id==2 || id==3)) {
      vec2 crop = (p*1286. + vec2(256.,293.)) / 512.;
      vec4 mask = texture2D(apertures,vec2(crop.x,1.-crop.y));
      gap = id==2 ? mask.r : mask.g;
      if (id==2) {
        // The brightest gaps in the fronds open first. Keep the trunks
        // opaque until the lens moves through the canopy.
        float foliage = 1.-smoothstep(.42,.87,color.b);
        gap *= 1.-max(foliage,mask.b)*(1.-smoothstep(.43,.62,age));
      }
    }
    return vec4(color,gap);
  }

  // Refract the aisle through the whirlpool. Measure the opening on the
  // incoming plate so portrait framing can't reveal its stretched edges.
  float cremaPortal(inout vec2 incoming, inout vec3 coffee) {
    vec2 plate = incoming*pullback;
    float settle = smoothstep(.53,.97,phase);
    // Let the signs curl with the foam while the cup stays upright.
    float radius = length(vec2(plate.x,min(plate.y,0.)));
    float twist = smoothstep(.31,1.05,radius)*(1.-settle);
    plate = turn(-.45*twist)*plate;
    plate.y *= 1.+.36*twist*smoothstep(.22,.85,abs(plate.x));
    incoming = plate/pullback;

    // Bright ribbons of crema travel across the roof and under the saucer.
    vec2 oval = (plate-vec2(0.,.04))/vec2(.89,.54*sqrt(pullback));
    oval.y *= 1.+.18*smoothstep(.05,.6,-oval.y);
    float rim = length(oval);
    vec2 flow = turn(4.6*rim-.55*clock)*oval;
    float foam = .24*coffee.r + .17*coffee.g + .13*(noise(flow*3.)-.5);
    float edge = rim + foam - .11 + .11*flow.y;
    float coverage = 1.-smoothstep(.28+.29*settle,1.13+.28*settle,edge);
    // The small bubbles near the lip catch the light just as the larger
    // highlights dive past the lens. Both come from the same coffee plate.
    vec2 froth = turn(2.3*rim-.65*phase-.14*clock)*oval*.34;
    vec3 beads = texture2D(front,.5+froth/vec2(film,-1.)).rgb;
    float gleam = smoothstep(.59,.96,beads.g)*coverage*(1.-coverage);
    gleam *= smoothstep(.29,.52,phase)*(1.-settle);
    coffee += (1.-coffee)*beads*gleam*2.;
    coverage *= 1.-.88*gleam;
    coverage = mix(coverage,1.,smoothstep(.76,.98,phase));
    float sides = 1.-smoothstep(.73+.15*settle,.94+.07*settle,abs(plate.x));
    return smoothstep(.24,.54,phase)*coverage*sides;
  }

  void main() {
    vec2 q = screen * vec2(aspect,1.);
    float edge = dot(screen,screen)*2.;
    vec2 axis = target(scene)*(1.-smoothstep(0.,.63,phase));
    vec2 p = q * (1.+edge*(.024+.023*rush)) / scale;
    vec2 incoming = (p-axis)*ratio;
    vec4 foreground = expose(front,scene,p*approach,phase,edge);
    vec3 a = foreground.rgb;

    if (phase>.22) {
      bool passage = scene==2 || scene==3;
      // Travel more slowly on the other side of the opening, arriving at
      // the normal plate scale exactly when the textures exchange places.
      // Even at the railing the bottom of the bay must cover the diners.
      if (passage) {
        float farScale = pow(ratio,.28+.72*phase);
        if (scene==2) farScale = min(max(2.84*approach,scale/${lens}),farScale);
        incoming = (p-axis)*farScale;
      }
      float portal = 0.;
      if (scene==1) portal = cremaPortal(incoming,a);
      vec3 b = expose(back,nextScene,incoming,phase-1.,edge).rgb;
      // Let the next view first appear as a reflection. Carry the rippled
      // transition out past the edges before exchanging the two textures.
      vec2 r = incoming/vec2(film,1.);
      float rim = length(r);
      float ripple = noise(9.*incoming+clock*.18) - .5;
      float opening = rim + .08*ripple + .085*(a.r-.5);
      float reveal = smoothstep(.24,.54,phase);
      float spread = smoothstep(.43,1.,phase);
      float feather = 1.-smoothstep(.05+.29*spread,.48+.13*spread,opening);
      float matte = reveal*mix(feather,1.,smoothstep(.74,.99,phase));
      if (scene==4) {
        float core = 1.-smoothstep(.08,.30,length(incoming));
        matte = mix(matte,1.,core*smoothstep(.28,.45,phase));
        float lamps = smoothstep(.51,.89,a.g);
        matte *= 1.-.55*lamps*smoothstep(.14,.30,rim)*(1.-smoothstep(.48,.71,phase));
      }
      float border = max(abs(r.x),abs(r.y));
      matte *= mix(1.-smoothstep(.32,.49,border),1.,smoothstep(.8,1.,phase));
      if (scene==1) matte = portal;
      if (scene==2) {
        float light = phase - .095*rim + .025*ripple;
        reveal = smoothstep(.33,.55,light);
        matte = reveal*foreground.a;
      }
      if (scene==3) {
        // Accelerate through the slot below the SkyPark. Keep the sun's
        // halo on the glass, but the road lights entirely behind it.
        float spread = smoothstep(.45,.76,phase);
        float halo = length(incoming*vec2(1.,.66)) + .045*ripple;
        float window = 1.-smoothstep(.012+.18*spread,.16+.32*spread,halo);
        reveal = smoothstep(.36,.61,phase);
        matte = foreground.a * mix(reveal*window,1.,smoothstep(.51,.75,phase));
        a += (1.-a) * vec3(1.,.54,.17) * exp(-6.*halo) * sin(3.14159*spread);
        b = mix(b,vec3(1.,.66,.29),.36*(1.-spread));
      }
      a = mix(a,b,matte);
      float bloom = matte*(1.-matte);
      if (passage) a += (1.-a)*bloom*vec3(.75,.35,.1);
      else if (scene==4) a += bloom * vec3(.24,.14,.09);
      else a += bloom * vec3(.48,.26,.12);
    }
    a *= 1.04-.33*edge;
    a += .015*(hash(gl_FragCoord.xy+floor(clock*24.))-.5);
    gl_FragColor = vec4(a,1.);
  }
`

function createLens(photos, surround) {
  const renderer = new T.WebGLRenderer({ alpha: false, depth: false, stencil: false })
  const textures = photos.map((image) => {
    const texture = new T.Texture(image)
    texture.needsUpdate = true
    return texture
  })
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const uniforms = {
    front: { value: textures[0] },
    back: { value: textures[1] },
    scene: { value: 0 },
    nextScene: { value: 1 },
    aspect: { value: 1 },
    film: { value: photos[0].width / photos[0].height },
    ratio: { value: magnification },
    scale: { value: 1 },
    clock: { value: 0 },
    rush: { value: 0 },
    phase: { value: 0 },
    tilt: { value: new T.Vector2() },
    apertures: { value: passageMask() },
    surround: { value: new T.CanvasTexture(surround) },
    approach: { value: 1 },
    pullback: { value: 1 },
  }
  const material = new T.ShaderMaterial({
    uniforms,
    vertexShader: `
      varying vec2 screen;
      void main() {
        screen = vec2(uv.x-.5,.5-uv.y);
        gl_Position = vec4(position.xy,0.,1.);
      }
    `,
    fragmentShader: diveShader,
  })
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), material)
  const canvas = renderer.domElement
  let failed = false
  renderer.debug.onShaderError = () => {
    failed = true
  }
  return {
    draw({ c, w, h, t }, { index, next, phase, rush, dx, dy, zoom, approach }) {
      if (failed || renderer.getContext().isContextLost()) return false
      const density = Math.min(c.canvas.width / w, Math.sqrt(1600000 / (w * h)))
      const width = Math.round(w * density)
      const height = Math.round(h * density)
      if (canvas.width !== width || canvas.height !== height) renderer.setSize(width, height, false)
      uniforms.aspect.value = w / h
      uniforms.front.value = textures[index]
      uniforms.back.value = textures[next]
      uniforms.scene.value = index
      uniforms.nextScene.value = next
      uniforms.clock.value = t
      uniforms.phase.value = phase
      uniforms.scale.value = zoom
      uniforms.approach.value = approach
      uniforms.pullback.value = framing(next, w / h, 0)
      uniforms.rush.value = rush
      uniforms.tilt.value.set(dx, dy)
      renderer.render(quad, camera)
      if (failed) return false
      c.drawImage(canvas, 0, 0, w, h)
      return true
    },
    close() {
      textures.forEach((texture) => texture.dispose())
      uniforms.apertures.value.dispose()
      uniforms.surround.value.dispose()
      material.dispose()
      quad.geometry.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}

// The same log camera on machines without WebGL, using an offscreen alpha matte.
function opticalPrint({ c, w, h, t }, state, photos, buffer, surround) {
  const { index, next, phase, zoom, dx, dy, approach } = state
  const width = (h * zoom * photos[0].width) / photos[0].height
  const opening = openings[index]
  const travel = T.MathUtils.smoothstep(phase, 0, 0.63)
  const centerX = w / 2 + dx * h
  const centerY = h / 2 + dy * h
  const roll = 0.014 * Math.sin(t)
  function align(ctx) {
    ctx.translate(centerX, centerY)
    ctx.rotate(roll)
    if (opening) {
      const offset = h * zoom * (1 - travel)
      ctx.translate(opening.x * offset, opening.y * offset)
    }
  }
  function print(ctx, id, scale, age) {
    ctx.save()
    align(ctx)
    if (id !== index) scale /= framing(id, w / h, 0)
    ctx.scale(scale, scale)
    if (opening && id === index) ctx.translate(-opening.x * h * zoom, -opening.y * h * zoom)
    if (id === 1 || id === 5) ctx.rotate(age * 0.42)
    const height = h * zoom * (id === 2 ? aisleHeight / 1286 : 1)
    if (index === 1 && id === 2 && phase < 0.93) {
      // Approximate the lens with overlapping columns on Canvas 2D. The
      // outer signs bend into the foam, leaving the central cup level.
      const fade = 1 - T.MathUtils.smoothstep(phase, 0.53, 0.93)
      const plate = photos[id]
      const columns = 384
      const stripWidth = width / columns + 1 / scale
      ctx.imageSmoothingQuality = 'medium'
      for (let i = 0; i < columns; i++) {
        const x = (i + 0.5) / columns - 0.5
        const curl = T.MathUtils.smoothstep(Math.abs(x), 0.14, 0.5) * fade
        const span = height * (1 - 0.22 * curl)
        const y = x * curl * height * 0.23
        ctx.drawImage(
          plate,
          plate.width * i / columns, 0, plate.width * stripWidth / width, plate.height,
          width * (i / columns - 0.5), y - span / 2, stripWidth, span,
        )
      }
    } else {
      ctx.drawImage(photos[id], -width / 2, -height / 2, width, height)
    }
    if (id === 4) {
      const pad = height * 896 / 643
      ctx.drawImage(surround, 0, 1792, 1152, 896, -width / 2, -height * 0.36 - pad, width, pad)
      ctx.drawImage(surround, 0, 2688, 1152, 896, -width / 2, height * 0.36, width, pad)
    }
    if ((id === 0 || id === 3) && w / h < 0.94) {
      const pad = height * 448 / 643
      const row = id === 0 ? 0 : 896
      ctx.drawImage(surround, 0, row, 1152, 448, -width / 2, -height * 0.42 - pad, width, pad)
      ctx.drawImage(surround, 0, row + 448, 1152, 448, -width / 2, height * 0.42, width, pad)
    }
    ctx.restore()
  }
  print(c, index, 1 / approach, phase)
  if (phase < 0.25) return
  if (opening?.path) {
    const size = (h * zoom) / (approach * 1286)
    const viewTransform = c.getTransform()
    c.save()
    align(c)
    c.scale(size, size)
    c.translate(
      -photos[index].width / 2 - opening.x * 1286,
      -(0.5 + opening.y) * 1286,
    )
    c.clip(opening.path)
    c.setTransform(viewTransform)
    c.globalAlpha = index === 3
      ? T.MathUtils.smoothstep(phase, 0.4, 0.73)
      : T.MathUtils.smoothstep(phase, 0.32, 0.61)
    // Keep the far plate large enough to cover the visible aperture.
    const limit = Math.max(2.84 * approach, zoom / lens)
    const ratio = magnification ** (0.28 + 0.72 * phase)
    const cover = 1 / (index === 2 ? Math.min(limit, ratio) : ratio)
    print(c, next, cover, phase - 1)
    if (opening.trunks && phase < 0.62) {
      align(c)
      c.scale(size, size)
      c.translate(-1152, -643 - opening.y * 1286)
      c.clip(opening.trunks)
      c.setTransform(viewTransform)
      c.globalAlpha = 1 - T.MathUtils.smoothstep(phase, 0.43, 0.62)
      print(c, index, 1 / approach, phase)
    }
    c.restore()
    return
  }
  if (buffer.width !== c.canvas.width || buffer.height !== c.canvas.height) {
    buffer.width = c.canvas.width
    buffer.height = c.canvas.height
  }
  const layer = buffer.getContext('2d')
  layer.save()
  layer.setTransform(c.getTransform())
  layer.clearRect(0, 0, w, h)
  print(layer, next, 1 / magnification, phase - 1)
  const radius = (h * zoom) / magnification
  align(layer)
  if (index === 1) {
    // Fit the feather to the portrait pullback, including the lower table.
    const pullback = framing(next, w / h, 0)
    layer.translate(0, 0.04 * radius / pullback)
    layer.scale(1.84 / pullback, 1.16 / Math.sqrt(pullback))
  } else {
    layer.scale(width / (h * zoom), 1)
  }
  // Fade the mask out as the new image fills the viewport.
  layer.globalAlpha = 1 - T.MathUtils.smoothstep(phase, index === 1 ? 0.965 : 0.88, 1)
  layer.globalCompositeOperation = 'destination-out'
  const inverse = layer.createRadialGradient(0, 0, 0, 0, 0, radius * 0.48)
  inverse.addColorStop(0.12 + 0.49 * phase, 'transparent')
  inverse.addColorStop(1, 'black')
  layer.fillStyle = inverse
  layer.fillRect(-w, -h, 2 * w, 2 * h)
  layer.restore()
  c.save()
  c.globalAlpha = T.MathUtils.smoothstep(phase, 0.25, 0.59)
  c.drawImage(buffer, 0, 0, w, h)
  c.restore()
}

export function kopi() {
  const photos = [art.kopi, art.crema, hawkerPlate(), bayPlate(), art.strait, starField()]
  const surround = portraitSurround()
  const buffer = document.createElement('canvas')
  let camera
  try {
    camera = createLens(photos, surround)
  } catch {
    // WebGL can be disabled by policy or exhausted by other tabs.
  }
  const state = { rush: 0, dx: 0, dy: 0 }
  let distance = 0
  function frame(view) {
    const { w, h, c, held, dt, t, x, y } = view
    const ease = 1 - Math.exp(-6 * dt)
    state.rush = mix(state.rush, held ? 1 : 0, ease)
    state.dx = mix(state.dx, held ? 0.045 * (clamp(x / w) - 0.5) : 0, ease)
    state.dy = mix(state.dy, held ? 0.034 * (clamp(y / h) - 0.5) : 0, ease)
    distance += dt * mix(0.285, 1.04, state.rush)
    const level = Math.floor(distance)
    const phase = distance - level
    const index = level % photos.length
    const next = (index + 1) % photos.length
    const full = Math.max(1, (w * photos[0].height) / (h * photos[0].width))
    const pullback = framing(index, w / h, phase)
    const zoom = (lens * full * magnification ** phase) / pullback
    if (index !== state.index && held && state.index !== undefined) {
      const pitch = [262, 330, 392, 494, 587, 784][index]
      view.tone?.(pitch, pitch * 0.99, 0.64)
    }
    const depth = openings[index]?.depth ?? 0
    const approach = 1 - depth * (index === 3
      ? T.MathUtils.smoothstep(phase, 0.48, 0.82)
      : T.MathUtils.smoothstep(phase, 0.56, 0.98))
    Object.assign(state, { index, next, phase, zoom, approach })
    if (!camera?.draw(view, state)) opticalPrint(view, state, photos, buffer, surround)

    // Lens-side dust catches sunlight, then becomes a field of near stars.
    c.save()
    c.globalCompositeOperation = 'lighter'
    for (let i = 0; i < 92; i++) {
      const z = (i * 0.618 + distance * 0.68) % 1
      const angle = i * 3.9 + 0.07 * t
      const r = h * 0.055 * 20 ** z
      const px = w / 2 + Math.cos(angle) * r
      const py = h / 2 + Math.sin(angle) * r
      const size = h * (0.00038 + z ** 5 * 0.003) * (1 + (i % 5) * 0.21)
      c.globalAlpha = 0.42 * Math.sin(z * Math.PI) * (0.62 + 0.38 * Math.sin(t * 1.5 + i))
      oval(c, px, py, size + r * state.rush * 0.022, size, '#ffd589', angle)
      if ((index === 4 || index === 5) && i % 6 === 0) {
        c.globalAlpha *= Math.sin(phase * Math.PI)
        glint(c, px, py, size * 7)
      }
    }
    c.restore()
    view.hint('Hold to dive deeper  ·  ' + destinations[phase < 0.72 ? index : next])
  }
  frame.close = () => camera?.close()
  return frame
}

// Sugar Crash uses the 800-unit square of the matched plates as world space.
// Shared coordinates keep chips, impacts and the silhouette locked to the bowl
// across camera kicks, device rotation and different pixel densities.
const sundae = new Path2D(`
  M259 488 L265 478 280 475 285 462 295 456 298 430 302 421 314 406
  315 381 321 366 331 354 330 342 333 332 340 327 341 319
  345 311 346 301 355 280 359 273 360 261 370 257 378 249
  Q378 241 386 241 Q398 233 403 244 Q420 236 422 254
  Q436 250 434 264 L444 271 442 278 447 283 450 296 455 302 457 315 455 318
  459 322 464 328 462 335 465 341 464 345 469 350 472 358
  473 365 478 373 477 381 481 384 481 389 486 391 492 398
  491 404 494 408 493 417 497 423 496 426 500 434 499 440
  502 446 502 452 506 462 511 460 526 473 536 468
  552 486 Q545 493 529 497 Q408 522 276 499 Q260 496 259 488 Z
`)

function fractureMap(c) {
  const cells = []
  for (let row = 0; row < 15; row++) {
    for (let col = 0; col < 16; col++) {
      const x = 268 + col * 18 + random(-7, 7)
      const y = 246 + row * 18 + random(-6, 6)
      if (c.isPointInPath(sundae, x, y)) cells.push({ x, y, row, depth: random(19, 30) })
    }
  }
  for (const cell of cells) {
    cell.below = cells.filter((b) => b.row === cell.row + 1 && Math.abs(b.x - cell.x) < 20)
  }
  return cells
}

// Round off the join where two neighbouring clumps meet.
function joinIce(a, b) {
  const overlap = Math.max(0, 12 - Math.abs(a - b))
  return Math.min(a, b) - (overlap * overlap) / 48
}

// Measure the lit outline once so the cut rounds into the actual sides
// of the photographed mound instead of terminating in a vertical slice.
function silhouette() {
  const c = document.createElement('canvas').getContext('2d')
  c.canvas.width = 311
  c.canvas.height = 286
  c.translate(-250, -230)
  c.fill(sundae)
  const pixels = c.getImageData(0, 0, 311, 286).data
  const top = Array.from({ length: 311 }, (_, x) => {
    let y = 0
    while (y < 286 && pixels[4 * (y * 311 + x) + 3] < 128) y++
    return y + 230
  })
  return top.map((y, x) => {
    let shoulder = y
    for (let i = -18; i <= 18; i++) {
      shoulder = Math.max(shoulder, (top[x + i] ?? 516) - 2.6 * Math.abs(i))
    }
    return shoulder
  })
}

function scoop(cells, outline, hits) {
  const live = cells.filter((cell) => !cell.gone)
  const surface = []
  for (let x = 250; x <= 560; x++) {
    let lip = 540
    let wall = 540
    for (const cell of live) {
      // Narrow at the base of each clump so distant survivors cannot
      // suspend a strip of ice over the syrup between them.
      const d = (x - cell.x) / 21
      const curve = 13 * d * d + 5 * d ** 4
      lip = joinIce(lip, cell.y - 6 + curve)
      wall = joinIce(wall, cell.y - cell.depth + curve)
    }
    const edge = outline[x - 250]
    wall = -joinIce(-edge, -wall)
    lip = Math.min(lip, wall + 37)
    surface.push({ lip, wall })
  }

  // Pass a spoon-sized bell over both edges together. This rounds the
  // deep V where opposing slopes meet and slumps the tips into shoulders.
  const back = new Path2D()
  const profile = surface.map((point, i) => {
    let wall = 0
    let lip = 0
    let total = 0
    for (let j = -15; j <= 15; j++) {
      const sample = surface[i + j] ?? point
      const weight = (1 - (j / 16) ** 2) ** 2
      wall += weight * sample.wall
      lip += weight * sample.lip
      total += weight
    }
    const x = i + 250
    wall /= total
    lip = lip / total + 2.7 * Math.sin(x * 0.23) + 1.3 * Math.cos(x * 0.61)
    if (hits >= 5) {
      // Let the steep flanks fail in small shelves. Offset the two sides
      // so they break at different heights, carrying the glaze with them.
      const slope = ((surface[i + 9] ?? point).wall - (surface[i - 9] ?? point).wall) / 18
      const flank = T.MathUtils.smoothstep(Math.abs(slope), 0.85, 2.7)
      const level = wall + (slope < 0 ? 12 : -9)
      const shelf = 13 + 10 * Math.sin(level * 0.103) + 3.4 * Math.cos(x * 0.43)
      const fall = flank * shelf
      wall += fall
      lip += fall
    }
    const grain = 1.7 * Math.sin(0.43 * x + Math.cos(x * 0.1)) + 0.92 * Math.sin(1.69 * x)
    back.quadraticCurveTo(x, wall + grain, x + 0.5, wall + grain)
    return { x, lip, wall }
  })
  back.lineTo(560, 540)
  back.lineTo(250, 540)
  back.closePath()
  return { back, profile }
}

// Carry the rose, pandan and palm sugar bands all the way down to the bowl.
// Mirror a clean strip of the serving behind finer, translucent granita.
function crushedIce(tile) {
  const c = tile.cloneNode().getContext('2d')
  c.scale(3, 3)
  c.translate(-250, -230)
  const unit = art.ice.width / 800
  for (let i = 0; i < 3; i++) {
    c.save()
    c.translate(404, 273 + 105 * i)
    c.scale(1, i === 1 ? -1 : 1)
    c.drawImage(art.ice, 321 * unit, 365 * unit, 155 * unit, 84 * unit, -160, -52.5, 320, 105)
    c.restore()
  }
  c.globalAlpha = 0.22
  c.drawImage(art.granita, 225, 218, 356, 313)
  c.save()
  c.translate(405, 373)
  c.rotate(-0.14)
  c.globalAlpha = 0.75
  c.globalCompositeOperation = 'overlay'
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      c.save()
      c.translate((i - 1) * 120, (j - 1) * 120)
      c.scale(i % 2 ? -1 : 1, j % 2 ? -1 : 1)
      c.drawImage(art.granita, -60, -60, 120, 120)
      c.restore()
    }
  }
  c.restore()
  c.globalAlpha = 1
  for (let i = 0; i < 1900; i++) {
    const x = random(270, 534)
    const y = random(241, 508)
    const r = random(0.18, 0.92)
    oval(c, x, y, r, r * 0.77, '#fffde99d', i)
  }
  const syrup = c.createLinearGradient(0, 473, 0, 505)
  syrup.addColorStop(0, '#8d182000')
  syrup.addColorStop(1, '#660a22b3')
  c.fillStyle = syrup
  c.fillRect(250, 444, 310, 72)
  return c.canvas
}

// Shade normal to the cut. The left-facing facets catch the open-air
// light, while the ice recedes into a cool hollow behind the front lip.
function shadeScoop(c, shell, profile) {
  for (let i = 0; i < profile.length - 1; i++) {
    const { x, wall, lip } = profile[i]
    if (wall > 516) continue
    const left = profile[Math.max(0, i - 5)].wall
    const right = profile[Math.min(profile.length - 1, i + 5)].wall
    const light = clamp(0.51 + (left - right) / 29 + (400 - x) * 0.002)
    const depth = clamp((lip - wall) / 23)
    const occlusion = depth * (0.32 - light * 0.22) * (0.78 + 0.22 * Math.cos(x * 0.18))
    const shade = c.createLinearGradient(0, wall, 0, Math.max(wall + 8, lip + 9))
    shade.addColorStop(0, '#fffad1a6')
    shade.addColorStop(0.17, 'rgba(255,244,202,' + light * 0.51 + ')')
    shade.addColorStop(0.45, 'rgba(255,239,186,' + light * 0.19 + ')')
    shade.addColorStop(0.71, 'rgba(46,32,58,' + occlusion + ')')
    shade.addColorStop(1, '#55183300')
    c.fillStyle = shade
    c.fillRect(x, 230, 1, 286)
    // Use the same profile for the glaze and the cavity, feathering the
    // near edge into the unbroken ice over a few crystal diameters.
    const glaze = shell.createLinearGradient(0, lip - 10, 0, lip + 9)
    glaze.addColorStop(0, '#000')
    glaze.addColorStop(1, '#0000')
    shell.fillStyle = glaze
    shell.fillRect(x, 230, 1, 286)
  }
}

function syrupBand(x) {
  return x < 376 ? 0 : x < 425 ? 1 : x < 451 ? 2 : 3
}

// Where the syrup meets the photographed rows of beans, translucent
// seeds and angular grass jelly as each row is exposed. Close below
// the frame so the same contours mask both the topping and its glints.
const submerged = [
  `M250 482 L278 490 Q282 496 296 494 L301 493 Q306 498 316 497
   C326 495 326 502 339 500 Q346 497 354 499 C360 503 368 499 371 499
   Q379 503 384 499 L393 497 Q396 501 410 501 L420 498
   Q434 502 445 497 Q454 494 462 498 L473 494 Q489 499 501 493
   L516 494 523 490 536 491 560 483`,
  `M250 474 L281 485 Q285 490 294 488 Q300 487 303 490
   C312 494 313 492 319 490 Q327 495 334 492 Q340 496 347 495
   L360 493 Q376 499 381 494 L399 493 Q402 497 412 496
   L420 492 C427 497 445 495 451 491 L465 488 Q473 493 483 491
   L502 490 506 486 527 488 560 474`,
  `M250 472 L281 482 Q288 486 298 483 L302 486 Q310 490 315 487
   L327 485 Q333 488 339 486 C346 493 357 489 364 489
   L378 491 384 488 Q391 492 396 489 L409 488
   C415 494 432 492 436 488 L449 489 Q456 487 458 484
   Q466 490 479 486 L497 484 504 481 520 484 560 472`,
  `M250 467 L286 477 300 478 Q302 482 310 481 L326 479
   C332 485 338 481 350 483 L359 481 Q370 486 383 484
   Q392 487 398 483 L412 482 Q418 487 429 486 L441 482
   Q453 485 458 480 Q465 484 477 482 L508 476 560 466`,
].map((edge) => new Path2D(edge + ' L560 520 250 520 Z'))

// The spoon passes behind the front row. Trace the skins independently
// of the fractured ice, dropping the outer beans and seeds as they spill.
const beanRow = `C308 470 321 459 325 473 Q330 472 335 475
  Q338 472 344 473 Q352 468 361 470 C366 461 383 461 386 470
  C396 464 400 471 401 480 Q405 476 409 478 C413 469 426 466 435 470`
const nearBeans = 'M281 497 Q279 487 283 480 C281 473 301 467 305 474 '
const frontRow = [
  nearBeans + beanRow + ` C435 459 449 457 454 466 C465 454 495 481 481 490
    L478 508 281 508 Z`,
  nearBeans + beanRow + ' C444 473 444 488 436 496 L431 508 281 508 Z',
  'M300 500 Q295 482 305 474 ' + beanRow + ' C444 473 444 488 436 496 L431 508 300 508 Z',
].map((row) => new Path2D(row))

function exposeRow(c, hits, food) {
  c.save()
  c.scale(3, 3)
  c.translate(-250, -230)
  // Two beans roll out onto the syrup before the last spoonful. They
  // share the waterline, reflected colour and highlights of the row.
  if (hits === 6) {
    for (const [x, y, topping, angle] of [[274, 479, 2, -0.42], [449, 482, 0, 0.99]]) {
      c.save()
      c.translate(x, y)
      drawTopping(c, { topping, angle, radius: 9, position: { x } }, food, 0)
      c.restore()
    }
  }
  const row = frontRow[hits - 5]
  c.shadowColor = '#450720b0'
  c.shadowBlur = 12
  c.shadowOffsetY = -4
  c.fillStyle = '#350719'
  c.fill(row)
  c.shadowColor = 'transparent'
  c.clip(row)
  c.drawImage(art.ice, 0, 0, 800, 800)
  // Catch the window on the newly exposed skins and transmit a wider,
  // softer patch of light through the translucent attap chee.
  oval(c, 316, 468, 2.7, 0.84, '#fff9e5bf', -0.47)
  oval(c, 369, 465, 3.2, 0.83, '#ffe9d1ae', 0.29)
  oval(c, 374, 466, 0.9, 0.62, '#fff6daaf')
  const light = c.createRadialGradient(418, 474, 1, 422, 481, 17)
  light.addColorStop(0, '#fffed3a6')
  light.addColorStop(0.52, '#ffdf994a')
  light.addColorStop(1, '#f8deb700')
  oval(c, 425, 483, 16, 13, light, -0.4)
  oval(c, 419, 473, 2.3, 1, '#fffdecec', -0.47)
  oval(c, 423, 472, 0.85, 0.6, '#fffae8c9')
  c.restore()
}

function immerseToppings(c, pool) {
  c.save()
  c.scale(3, 3)
  c.translate(-250, -230)
  // Rose syrup wicks up the sides. Only short stretches facing the
  // window reflect white, with dark gaps between adjacent toppings.
  c.globalCompositeOperation = 'source-atop'
  c.lineJoin = 'round'
  c.lineCap = 'round'
  c.strokeStyle = '#65192b83'
  c.lineWidth = 7
  c.filter = 'blur(7px)'
  c.stroke(pool)
  c.globalCompositeOperation = 'destination-out'
  c.filter = 'blur(3px)'
  c.fillStyle = '#000'
  c.fill(pool)
  c.globalCompositeOperation = 'source-atop'
  c.filter = 'none'
  c.strokeStyle = '#ffcc9999'
  c.lineWidth = 2
  c.setLineDash([5, 24, 0.8, 2, 2, 37, 9, 18, 3, 11])
  c.stroke(pool)
  c.lineWidth = 1.15
  c.strokeStyle = '#fff9dcee'
  c.setLineDash([1.4, 28, 0.5, 2, 2, 39, 4, 19, 1, 16])
  c.stroke(pool)
  // Sink a soft, tinted reflection into the liquid just below each
  // exposed edge. Use the cut layer itself so it follows the last shards.
  c.globalCompositeOperation = 'destination-over'
  c.clip(pool)
  c.globalAlpha = 0.39
  c.filter = 'blur(5px)'
  c.drawImage(c.canvas, 0, 690, 930, 144, 251, 463, 310, 48)
  c.restore()
}

// Bake only after a hit. Light grazes the far rim and falls away behind
// the nearer lip, where the untouched syrup and toppings cast a soft shadow.
function redrawIce(c, shell, core, cells, outline, hits, atlas, food) {
  const { back, profile } = scoop(cells, outline, hits)
  shell.save()
  shell.clearRect(0, 0, shell.canvas.width, shell.canvas.height)
  shell.scale(3, 3)
  shell.translate(-250, -230)
  shell.drawImage(art.ice, 0, 0, 800, 800)
  shell.globalCompositeOperation = 'destination-out'

  c.save()
  c.clearRect(0, 0, c.canvas.width, c.canvas.height)
  c.scale(3, 3)
  c.translate(-250, -230)
  c.clip(sundae)
  c.clip(back)
  c.drawImage(core, 250, 230, 310, 286)
  shadeScoop(c, shell, profile)
  if (hits >= 5) {
    // Clear the old row from the shell so the cut only exposes ice.
    const fade = shell.createLinearGradient(0, 445, 0, 460)
    fade.addColorStop(0, '#0000')
    fade.addColorStop(1, '#000')
    shell.fillStyle = fade
    shell.fillRect(250, 445, 310, 71)
  }
  shell.restore()
  c.lineJoin = 'round'
  c.strokeStyle = '#fff8da4a'
  c.lineWidth = 1.45
  c.stroke(back)
  c.shadowColor = '#40132c4a'
  c.shadowBlur = 28
  c.shadowOffsetX = 7
  c.shadowOffsetY = -7
  c.drawImage(shell.canvas, 250, 230, 310, 286)
  if (hits >= 5) {
    // More light passes through the broken crown as it gets thinner.
    const crest = profile.reduce((a, b) => (a.wall < b.wall ? a : b))
    const glow = c.createRadialGradient(crest.x - 14, crest.wall, 0, crest.x - 14, crest.wall, 65)
    glow.addColorStop(0, '#ffffd6bc')
    glow.addColorStop(0.4, '#ffb87161')
    glow.addColorStop(1, '#ff6d5500')
    c.shadowColor = 'transparent'
    c.globalCompositeOperation = 'screen'
    c.globalAlpha = (hits - 4) / 3
    c.fillStyle = glow
    c.fillRect(250, 230, 310, 286)
  }
  c.restore()

  // Leave loose, translucent granules along the broken rim. Index them
  // by position so untouched clusters stay put between impacts.
  c.save()
  c.scale(3, 3)
  c.translate(-250, -230)
  for (let i = 4; i < profile.length - 4; i++) {
    const { x, wall } = profile[i]
    if (wall > 486) continue
    // Sample steep edges more densely so crystals wrap around the sides.
    const steep = hits >= 5 && Math.abs(profile[i + 1].wall - profile[i - 1].wall) > 4
    if (!steep && i % 3 !== 1) continue
    const sprite = syrupBand(x) + 4 * (i % flakeVariants)
    const radius = (steep ? 9.2 : 4.7) + 2.4 * Math.cos(i * 0.93)
    c.save()
    c.translate(x, wall + 1.5 + Math.sin(i * 1.31))
    c.rotate(i)
    c.globalAlpha = 0.66
    c.drawImage(atlas, sprite * 96, 0, 96, 96, -radius, -radius, 2 * radius, 2 * radius)
    c.restore()
  }
  c.restore()
  if (hits >= 5) exposeRow(c, hits, food)
  if (hits >= 4) immerseToppings(c, submerged[hits - 4])
}

// Shrink toward the pool as the support melts away. Apply the same
// projection to the impact and the chips that leave the mound.
function slump(amount) {
  return { width: 1 - 0.34 * amount, height: 1 - 0.22 * amount, sink: 7 * amount }
}

function settleCell(cell, { width, height, sink }) {
  cell.x = 400 + (cell.x - 400) * width
  cell.y = 490 + (cell.y - 490) * height + sink
}

function fracture(cells, x, y, hit) {
  const live = cells.filter((cell) => !cell.gone)
  const count = Math.ceil(live.length / (9 - hit))
  // Project even low swipes onto the exposed crown. A rounded spoon
  // shears deepest under the finger, leaving shoulders on either side.
  const reach = 31 + 5 * hit
  const centre = clamp(x, 400 - reach, 400 + reach)
  // As the mound loses support, widen the cut to bring down tall
  // flanks even when the player keeps tapping the same hollow.
  const radius = clamp(31 + (y - 240) * 0.09, 29, 55) + 9 * (hit - 1) ** 2
  // The dense core where rose meets pandan holds together as the loose
  // sides fall away. Keep a dome of real cells above the back rim so
  // the last spray starts in the same ice the player just saw.
  const packed = T.MathUtils.smoothstep(hit, 2, 6.5)
  const cost = (s) => {
    const cut = s.y + (s.x - centre) ** 2 / radius
    const core = 500 - Math.hypot(s.x - 370, (500 - s.y) * 0.45)
    return mix(cut, core, packed) + (8 - 5 * packed) * Math.sin(s.x * 0.1)
  }
  live.sort((a, b) => cost(a) - cost(b))
  const broken = live.slice(0, count)
  for (const cell of broken) cell.gone = true
  // Detach unsupported overhangs from the bottom up.
  for (let i = cells.length - 1; i >= 0; i--) {
    const s = cells[i]
    if (broken.length >= live.length - (8 - hit)) break
    if (!s.gone && s.y < 478 && s.below.every((base) => base.gone)) {
      s.gone = true
      broken.push(s)
    }
  }
  return broken
}

// Bake defocused rows so a near-lens fragment still costs one sprite.
function focusStack(atlas, size) {
  const c = atlas.getContext('2d')
  for (let i = 1; i < 6; i++) {
    c.filter = 'blur(' + (i * size) / 72 + 'px)'
    c.drawImage(atlas, 0, 0, atlas.width, size, 0, size * i, atlas.width, size)
  }
  return atlas
}

// Alternate shards, compact nuggets and loose sprays of crystals.
// Each column carries its own silhouette through the focus stack.
const flakeVariants = 8
const flakeShadowRow = 6
function flakes() {
  const atlas = document.createElement('canvas')
  atlas.width = 96 * 4 * flakeVariants
  atlas.height = 96 * (flakeShadowRow + 1)
  const c = atlas.getContext('2d')
  const syrup = [
    [347, 386],
    [397, 393],
    [439, 414],
    [464, 422],
  ]
  for (let i = 0; i < 4 * flakeVariants; i++) {
    c.save()
    c.translate(i * 96 + 48, 48)
    const flake = new Path2D()
    const shape = Math.floor(i / 4) % 3
    const [ratio, facets, radius, grains] = [
      [0.66, 20, 27, 22],
      [0.85, 31, 24, 25],
      [0.65, 22, 19, 35],
    ][shape]
    const aspect = ratio * random(0.75, 1.1)
    for (let j = 0; j < facets; j++) {
      const angle = (j * tau) / facets
      const r = radius + random(-8, 4) + 5 * Math.cos(3 * angle + i)
      flake.lineTo(r * Math.cos(angle), r * aspect * Math.sin(angle))
    }
    flake.closePath()
    for (let j = 0; j < grains; j++) {
      const angle = random(0, tau)
      const x = Math.cos(angle) * random(radius - 5, 36)
      const y = Math.sin(angle) * aspect * random(radius - 5, 36)
      const r = random(1.6, 5.4)
      flake.moveTo(x + r, y)
      flake.arc(x, y, r, 0, tau)
    }
    // A darker underside shows between the crystals as a clump turns.
    c.save()
    c.translate(2, 4)
    c.fillStyle = '#67466865'
    c.fill(flake)
    c.restore()
    c.shadowColor = '#f9eed781'
    c.shadowBlur = 3
    c.fillStyle = '#effffd50'
    c.fill(flake)
    c.shadowBlur = 0
    c.clip(flake)
    const crop = random(82, 240)
    c.drawImage(art.granita, random(0, 1040), random(0, 1040), crop, crop, -48, -48, 96, 96)
    const [x, y] = syrup[i % syrup.length]
    c.globalAlpha = i < 20 ? random(0.38, 0.81) : 0.12
    c.drawImage(art.ice, -x * 3, -y * 3 + random(-50, 50), 2400, 2400)
    c.globalAlpha = 1
    const light = c.createLinearGradient(-14, -24, 18, 25)
    light.addColorStop(0, '#fff7c8df')
    light.addColorStop(0.4, '#fffde900')
    light.addColorStop(0.86, '#361f2e73')
    light.addColorStop(1, '#adeaff73')
    c.fillStyle = light
    c.fillRect(-48, -48, 96, 96)
    // Angled faces catch the sun along the fractured edge.
    c.strokeStyle = '#fff9df96'
    c.lineWidth = 2.1
    c.stroke(flake)
    for (let j = 0; j < 23; j++) {
      const u = random(-35, 35)
      const v = random(-30, 20)
      const w = random(1, 4)
      const h = random(1, 4)
      c.fillStyle = j % 3 ? '#fffef0c9' : '#cff6ff95'
      c.beginPath()
      c.moveTo(u - w, v + h)
      c.lineTo(u, v - h)
      c.lineTo(u + w, v - h * 0.5)
      c.fill()
    }
    c.restore()
  }
  focusStack(atlas, 96)
  // Tint a soft copy of each actual silhouette. Leave a little of the
  // syrup colour in the light transmitted through the ice onto the table.
  const row = 96 * flakeShadowRow
  c.filter = 'none'
  c.drawImage(atlas, 0, 4 * 96, atlas.width, 96, 0, row, atlas.width, 96)
  c.globalCompositeOperation = 'source-atop'
  c.fillStyle = '#29213acc'
  c.fillRect(0, row, atlas.width, 96)
  return atlas
}

// Individual red beans, sweetcorn and attap chee sampled from the bowl.
const toppingSamples = [
  [394, 286, 7.4, 12, 0.15],
  [411, 299, 11, 5.4, 0.23],
  [374, 469, 9, 5.7, 0.13],
  [294, 475.5, 9.4, 4.5, -0.25],
  [393, 309, 8.9, 7.1, 0.43],
  [417, 285, 6.7, 9.6, 0.24],
  [425, 482, 13, 10.5, -0.43],
  [470, 477, 15, 8.4, 0.72],
  [449, 490, 15, 7.2, -0.26],
]

// One cut face with a shallow dent and one kernel tipped onto its
// side, tapering from a full shoulder to the pale end of the germ.
const kernels = [
  new Path2D(`M-.97 -.38 Q-.91 -1.07 -.51 -.96 Q-.09 -.82 .31 -.96
    C.82 -1.1 .93 -.83 1 -.11 L.93 .48 Q.83 .96 .2 .99
    L-.54 .94 C-.99 .87 -1.07 .45 -.97 -.38 Z`),
  new Path2D(`M-.95 -.58 Q-.91 -.95 -.43 -.98 L.49 -.94
    C1.05 -.9 1.05 -.45 .91 -.12 L.45 .79 Q.3 1.08 -.12 .94
    L-.54 .78 C-.91 .62 -1.08 .12 -.95 -.58 Z`),
]

function toppings() {
  const atlas = document.createElement('canvas')
  atlas.width = 112 * toppingSamples.length
  atlas.height = 112 * 6
  const c = atlas.getContext('2d')
  toppingSamples.forEach(([x, y, rx, ry, angle], i) => {
    c.save()
    c.translate(112 * i + 56, 56)
    c.scale(3, 3)
    const seed = i >= 6
    const kernel = kernels[i - 4]
    c.beginPath()
    if (kernel) {
      const sample = c.getTransform()
      c.rotate(angle)
      c.scale(rx, ry)
      c.clip(kernel)
      c.setTransform(sample)
    } else if (seed) {
      // Vary the lobe and taper of each palm seed as it turns in the light.
      c.rotate(angle)
      c.moveTo(-rx, 0)
      c.bezierCurveTo(-rx, -ry, rx * (i === 7 ? 0.75 : -0.1), -1.5 * ry, rx, -0.24 * ry)
      c.bezierCurveTo(rx * 1.22, ry, -rx * 0.93, ry * 1.58, -rx, 0)
      c.rotate(-angle)
      c.clip()
    } else {
      c.ellipse(0, 0, rx, ry, angle, 0, tau)
      c.clip()
    }
    if (seed) c.globalAlpha = 0.82
    c.drawImage(art.ice, -x, -y, 800, 800)
    c.globalAlpha = 1
    const glaze = c.createRadialGradient(-2, -2, 2, 0, 0, Math.max(rx, ry))
    glaze.addColorStop(0, '#fff7d609')
    glaze.addColorStop(1, seed ? '#c9b78333' : '#33091c66')
    c.fillStyle = glaze
    c.fillRect(-18, -18, 36, 36)
    if (seed) {
      // The palm seed transmits the warm background through a cool core.
      c.rotate(angle)
      const sheen = c.createLinearGradient(0, -ry, 0, ry)
      sheen.addColorStop(0, '#ffedd266')
      sheen.addColorStop(0.38, '#85c4ce22')
      sheen.addColorStop(0.74, '#65492e52')
      sheen.addColorStop(1, '#ffffd257')
      c.fillStyle = sheen
      c.fillRect(-rx, -ry, rx * 2, ry * 2)
      c.strokeStyle = '#fff8e685'
      c.lineCap = 'round'
      c.lineWidth = 1
      c.beginPath()
      c.ellipse(0, 0, rx - 2.5, ry - 1.9, 0, 3.56, 4.42)
      c.stroke()
      oval(c, -4.6, -ry * 0.57, 2.3, 0.92, '#fffdeed4', -0.49)
      oval(c, 6.4, 5.2, 1.8, 0.55, '#fffee9c4', -0.61)
    } else if (i < 4) {
      c.rotate(angle)
      c.scale(rx, ry)
      const skin = c.createRadialGradient(0, 0, 0.2, 0, 0, 1)
      skin.addColorStop(0, '#76112666')
      skin.addColorStop(0.76, '#49091885')
      skin.addColorStop(1, '#d5653955')
      c.fillStyle = skin
      c.fillRect(-1, -1, 2, 2)
      // The pale seam sits just inside one edge of the seed coat.
      if (rx < ry) c.rotate(Math.PI / 2)
      oval(c, 0.09, 0.7, 0.42, 0.16, '#30061b88', -0.15)
      oval(c, 0.03, 0.74, 0.29, 0.07, '#eba167a6', -0.19)
    } else {
      c.rotate(angle)
      c.scale(rx, ry)
      const flesh = c.createLinearGradient(-1, -0.35, 1, 0.42)
      flesh.addColorStop(0, '#ce7416a6')
      flesh.addColorStop(0.21, '#ffdf5861')
      flesh.addColorStop(0.63, '#ffc51f57')
      flesh.addColorStop(1, '#8e3808b5')
      c.fillStyle = flesh
      c.fill(kernel)
      // A creamy crease in the broad crown, a slim ridge on the side.
      c.beginPath()
      if (i === 4) {
        c.moveTo(-0.84, -0.53)
        c.bezierCurveTo(-0.5, 0.42, 0.69, 0.26, 0.84, -0.62)
        c.quadraticCurveTo(0.04, -0.14, -0.84, -0.53)
      } else {
        c.moveTo(-0.62, -0.75)
        c.quadraticCurveTo(-0.61, 0.91, 0.25, 0.88)
        c.quadraticCurveTo(-0.27, 0.58, -0.62, -0.75)
      }
      c.fillStyle = '#fff4ac88'
      c.fill()
      const edge = c.createRadialGradient(0, 0, 0.62, 0, 0, 1.17)
      edge.addColorStop(0, '#96410000')
      edge.addColorStop(1, '#631e0f9c')
      c.fillStyle = edge
      c.fill(kernel)
      c.lineWidth = 0.12
      c.strokeStyle = '#94431084'
      c.stroke(kernel)
    }
    c.restore()
  })
  return focusStack(atlas, 112)
}

function chip(cell, x, y, final, small = false) {
  const force = final ? 1.34 : 1
  const velocity = new T.Vector3(
    clamp((cell.x - x) * 5, -260, 260) + random(-185, 185),
    random(-545, -155) + clamp((cell.y - y) * 3, -90, 150),
    random(18, 410),
  ).multiplyScalar(force)
  return {
    velocity,
    position: new T.Vector3(cell.x, cell.y, 0),
    spin: random(5, 18),
    angle: random(0, tau),
    age: 0,
    bounces: 0,
    topping: -1,
    radius: small ? random(2.5, 5.5) : random(6, 13),
    sprite: syrupBand(cell.x) + Math.floor(random(0, flakeVariants)) * 4,
  }
}

const focalLength = 660
const gravity = 1170
const toppingGravity = 1560
const tableY = 572

// The crown releases corn and beans, then the lower scoops dislodge
// the palm seeds. Reserve wet patches outside the foot (x 330–474,
// down to y 587). Each entry gives projected x, depth, sample and spread.
const toppingLandings = {
  1: [[289, 14, 0, 0.92], [505, 44, 4, 0.48]],
  2: [[324, 128, 2, 0.66], [543, 74, 1, 0.54], [277, 40, 5, 0.5]],
  5: [[476, 97, 7, 0.89]],
  6: [[315, 52, 6, 0.76], [491, 12, 2, 0.69]],
  // The late beans skid into the two wet palm seeds, with one rolling
  // all the way to the foreground between the little clusters.
  7: [[370, 85, 8, 0.96], [306, 65, 3, 0.62]],
  8: [[284, 58, 1, 0.65], [425, 118, 0, 0.48], [486, 109, 3, 0.78]],
}

function spillTopping(s, [x, z, topping, pool], shape) {
  const [sourceX, sourceY, rx, ry, axis] = toppingSamples[topping]
  if (topping >= 6) {
    // Seeds break free from their pocket on the right, even when the
    // spoon enters on the opposite side of the mound.
    s.position.set(sourceX, sourceY, 0)
    settleCell(s.position, shape)
  }
  const flight = s.position.y < 355 ? random(0.75, 0.84) : random(0.41, 0.53)
  const target = 400 + (x - 400 + random(-3, 3)) * (1 - z / focalLength)
  s.velocity.set(
    (target - s.position.x) / flight,
    (tableY - s.position.y) / flight - 0.5 * toppingGravity * flight,
    z / flight,
  )
  s.topping = topping
  s.radius = topping >= 6 ? random(6.3, 7.2) : random(5.6, 7.5)
  s.pool = pool
  s.spin = random(5, 10) * Math.sign(s.velocity.x)
  // Measure the vertical support of the rotated ellipse in the resting
  // pose. The tapered palm seeds sit slightly inside the sample bounds.
  const roll = topping >= 6
    ? [-0.39, 0.34, -0.08][topping - 6] + random(-0.09, 0.09)
    : random(-0.34, 0.34)
  // Rest the wide crown on its flat edge and the tapered kernel on
  // its sloping side, so each catches a different part of the window.
  let tilt = roll + (rx < ry ? Math.PI / 2 : 0)
  if (topping === 4) tilt = 0.12 + roll * 0.42
  if (topping === 5) tilt = Math.PI / 2 - 0.24 + roll * 0.46
  s.restAngle = tilt - axis
  const support = Math.hypot(rx * Math.sin(tilt), ry * Math.cos(tilt))
  s.foot = support * 0.85 * (topping >= 6 ? 0.88 : 1) * s.radius / 8
  // A tilted fruit touches the table to one side of its centre.
  s.contactX = (rx ** 2 - ry ** 2) * Math.sin(tilt) * Math.cos(tilt) / support * s.radius / 8
}

function updatePiece(s, dt) {
  s.age += dt
  if (s.impact && s.bounces >= 2) return
  s.angle += dt * s.spin
  const acceleration = s.topping >= 0 ? toppingGravity : gravity
  s.position.addScaledVector(s.velocity, dt)
  s.position.y += 0.5 * acceleration * dt * dt
  s.velocity.y += acceleration * dt
  // The camera is slightly above the table. Close chips fall past the lens,
  // distant ones skip and skid along the wet laminate.
  if (s.position.y > tableY && s.velocity.y > 0 && s.position.z < 242) {
    // Stop the skid at the point of contact even on slower displays.
    const overshoot = (s.position.y - tableY) / s.velocity.y
    s.position.addScaledVector(s.velocity, -overshoot)
    s.position.y = tableY
    s.velocity.y *= s.bounces++ < 2 ? -0.34 : 0
    s.velocity.x *= 0.61
    s.velocity.z *= 0.55
    s.spin *= 0.63
    if (s.topping >= 0 && s.bounces === 1) {
      const turn = s.angle - s.restAngle
      const offset = 0.5 * Math.atan2(Math.sin(2 * turn), Math.cos(2 * turn))
      s.impact = { ...s.position, time: s.age, angle: s.angle, offset, stain: syrupOutline(s) }
      s.velocity.multiplyScalar(s.topping >= 6 ? 0.24 : 0.33)
    }
  }
}

// Build the meniscus once per landing. Surface tension rounds the
// lobes and a thin tongue follows the direction of the initial skid.
function syrupOutline(s) {
  const phase = s.radius * 7 + s.topping
  const skid = clamp(s.velocity.x / 70, -1, 1)
  const points = []
  for (let i = 0; i < 32; i++) {
    const a = (tau * i) / 32
    const r = 1 + 0.21 * Math.sin(3 * a + phase) + 0.15 * Math.cos(5 * a - phase) +
      0.09 * Math.cos(11 * a + phase)
    const tail = Math.max(0, Math.cos(a) * Math.sign(skid)) ** 16 * skid
    points.push([2.35 * r * Math.cos(a) + 1.4 * tail, 1.33 * r * Math.sin(a)])
  }
  const path = new Path2D()
  for (let i = 0; i <= points.length; i++) {
    const [x, y] = points[i % points.length]
    const [nx, ny] = points[(i + 1) % points.length]
    if (i === 0) path.moveTo((x + nx) / 2, (y + ny) / 2)
    else path.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2)
  }
  path.closePath()
  return path
}

const syrupPools = [
  [1.12, 0.37, 0.14, '#930424'],
  [1.26, 0.18, -0.17, '#9c4919'],
  [0.55, 0.22, 0.04, '#682535'],
  [0.84, 0.34, 0.22, '#f3bf88'],
  [1, 0.29, 0.11, '#cf6d1f'],
  [1.08, 0.31, -0.12, '#df9a42'],
  [1.3, 0.49, -0.15, '#daa765'],
  [1.43, 0.38, 0.12, '#c0603d'],
  [1, 0.6, -0.04, '#d59f73'],
]

function syrupStain(c, s) {
  const { x, y, z, time, stain } = s.impact
  const zoom = focalLength / (focalLength - z)
  const spread = zoom * s.radius * s.pool * mix(0.45, 1, T.MathUtils.smoothstep(s.age - time, 0, 0.14))
  const [width, depth, angle, tint] = syrupPools[s.topping]
  c.save()
  c.translate(400 + (x - 400) * zoom, 400 + (y + s.foot - 400) * zoom)
  c.rotate(angle)
  c.scale(spread * width, spread * depth)
  // Let the real laminate and its reflections show through the syrup.
  const glaze = c.createRadialGradient(0, 0, 0.3, 0, 0, 3.5)
  glaze.addColorStop(0, '#260912b3')
  glaze.addColorStop(0.48, tint + (s.topping >= 6 ? '46' : '8c'))
  glaze.addColorStop(1, tint + '00')
  c.fillStyle = glaze
  c.fill(stain)
  c.lineCap = 'round'
  c.strokeStyle = '#ffe7b5b3'
  c.lineWidth = 0.09
  c.setLineDash([0.36, 0.29, 0.08, 3.2])
  c.lineDashOffset = s.radius * 3
  c.stroke(stain)
  for (let i = 0; i < 5 - (s.topping % 4); i++) {
    const a = i * 2.4 + s.topping * 0.87
    const r = 2.7 + Math.sin(i * 12.1 + s.topping) * 0.8
    const dx = Math.cos(a) * r
    const dy = Math.sin(a) * r
    oval(c, dx, dy, 0.26 - i * 0.04, 0.17, tint + '87', a)
    oval(c, dx, dy - 0.09, 0.07, 0.045, '#fff3cfd9')
  }
  c.restore()
}

function drawTopping(c, s, food, blur, reflection = false) {
  const r = (s.radius * 56) / 24
  const settle = s.impact ? T.MathUtils.smoothstep(s.age - s.impact.time, 0, 0.14) : 0
  const angle = s.impact ? s.impact.angle - s.impact.offset * settle : s.angle
  c.scale(1, 0.85)
  c.rotate(angle)
  c.scale(mix(0.86 + 0.22 * Math.cos(s.angle * 0.83), 1, settle), 1)
  c.drawImage(food, 112 * s.topping, 112 * blur, 112, 112, -r, -r, 2 * r, 2 * r)
  if (reflection) return

  // Project the window onto the rotating skin. Its reflection stays on
  // the sunward side, flashing as the long axis catches the light.
  const [, , rx, ry, axis] = toppingSamples[s.topping]
  const tilt = angle + axis
  c.rotate(axis)
  c.scale(rx * s.radius / 8, ry * s.radius / 8)
  const kernel = kernels[s.topping - 4]
  if (kernel) c.clip(kernel)
  c.rotate(-tilt - 0.48)
  const shine = 0.5 + 0.5 * Math.cos(2 * tilt + s.radius)
  const sunlight = clamp((390 - s.position.x) / 106)
  if (s.topping >= 6) {
    // A broad transmitted glow inside the palm seed, with a sharper
    // caustic at the bottom and a pair of small window reflections.
    const pulp = c.createRadialGradient(-0.1, -0.45, 0, 0, 0, 0.96)
    pulp.addColorStop(0, '#fff6c885')
    pulp.addColorStop(0.46, '#ffefbd30')
    pulp.addColorStop(0.83, '#47696026')
    pulp.addColorStop(1, '#52292200')
    oval(c, 0, 0, 1, 1, pulp)
    oval(c, 0.06, 0.72, 0.32, 0.073, '#ffdf9f92', -0.21)
    oval(c, -0.12, -0.59, 0.1 + 0.12 * shine, 0.074, '#fffef7ed', -0.27)
    oval(c, 0.14, -0.66, 0.055, 0.041, '#fff9e7dd')
    return
  }
  if (kernel) {
    // The window stays above the kernel even if the sample turns over.
    const light = c.createLinearGradient(0, -1, 0, 1)
    light.addColorStop(0, `rgba(${mix(213, 255, sunlight)}, 241, ${mix(255, 206, sunlight)}, ${mix(0.44, 0.79, sunlight)})`)
    light.addColorStop(0.43, '#fff2c900')
    light.addColorStop(0.86, '#50151cbb')
    light.addColorStop(1, '#b9511488')
    c.fillStyle = light
    c.fillRect(-1.5, -1.5, 3, 3)
    oval(c, -0.12, -0.61, 0.1 + 0.14 * shine, 0.088, '#fffef4e3', -0.16)
    oval(c, 0.15, -0.63, 0.052, 0.041, '#fff5def0')
    return
  }
  const glaze = c.createLinearGradient(0, -1, 0, 1)
  glaze.addColorStop(0, `rgb(${mix(174, 255, sunlight)}, 231, ${mix(234, 188, sunlight)}, 0.81)`)
  glaze.addColorStop(0.27, '#ffc08f24')
  glaze.addColorStop(0.52, '#590e1b00')
  glaze.addColorStop(0.89, '#190615d4')
  glaze.addColorStop(1, '#4f1925bc')
  oval(c, 0, 0, 1, 1, glaze)
  c.globalAlpha *= (0.18 + 0.57 * shine + 0.25 * sunlight) / (1 + blur)
  oval(c, -0.12, -0.65, 0.12 + 0.16 * shine, 0.104, '#fff9e7', -0.19)
  oval(c, 0.26, -0.63, 0.08, 0.068, '#fff5de', 0.3)
}

function drawFlake(c, s, atlas, row) {
  const r = s.radius * 1.08
  c.rotate(s.angle)
  c.scale(1, 0.8 + 0.2 * Math.sin(s.angle * 1.7))
  c.drawImage(atlas, 96 * s.sprite, 96 * row, 96, 96, -r, -r, 2 * r, 2 * r)
}

function drawChip(c, s, atlas, food) {
  const { x, y, z } = s.position
  const zoom = focalLength / (focalLength - z)
  c.save()
  c.translate(400 + (x - 400) * zoom, 400 + (y - 400) * zoom)
  c.scale(zoom, zoom)
  c.globalAlpha = s.topping >= 0 ? 1 : clamp((1.95 - s.age) * 2) * clamp((540 - z) / 145)
  // The focus plane crosses the bowl. Flakes soften as they scatter
  // out of the centre of the frame, even when their forward speed is low.
  const distance = Math.hypot(x - 400, y - 400)
  const scatter = T.MathUtils.smoothstep(distance, 125, 295) * clamp(s.age * 6)
  const defocus = T.MathUtils.smoothstep(z, 36, 365)
  if (s.topping >= 0) {
    const blur = Math.max(s.topping >= 6 ? 1 : 0, Math.round(5 * defocus))
    drawTopping(c, s, food, blur)
  } else {
    const blur = Math.round(1 + 4 * Math.max(defocus, scatter * 0.82))
    c.globalAlpha *= 0.93 - 0.26 * scatter
    drawFlake(c, s, atlas, blur)
    const shine = Math.sin(s.angle)
    if (shine > 0.967 && blur <= 2 && s.age < 1.5) {
      glint(c, 0, 0, (shine - 0.967) * 37 * s.radius / blur)
    }
  }
  c.restore()
}

function contactShadow(c, piece, food, atlas) {
  const { x, y, z } = piece.position
  const height = Math.max(0, tableY - y)
  if (z >= 242 || height > 90) return
  const zoom = focalLength / (focalLength - z)
  const foot = piece.foot ?? piece.radius * 0.49
  const tableX = 400 + (x - 400) * zoom
  const floor = 400 + (tableY - 400 + foot) * zoom
  if (floor < 589 && Math.abs(tableX - 400) < 84) return
  c.save()
  c.translate(tableX, floor)
  c.scale(zoom, zoom)
  if (piece.topping < 0) {
    const fade = clamp((1.95 - piece.age) * 2)
    // A broken reflection of the syrup colour meets the shard on
    // each skip. The rough wet surface diffuses it within a few pixels.
    if (height < 15 && piece.radius > 5.5) {
      c.save()
      c.globalAlpha = 0.32 * fade * (1 - height / 15) ** 2
      c.scale(1, -0.46)
      c.translate(0, -foot - height)
      drawFlake(c, piece, atlas, 5)
      c.restore()
    }
    // Flatten the same tumbling shard in perspective. Its shadow loses
    // contrast quickly as it lifts off the wet laminate between bounces.
    c.globalAlpha = 0.24 * fade * (1 - height / 90) ** 4
    c.translate(height * 0.13, 0)
    c.scale(1, 0.43)
    drawFlake(c, piece, atlas, flakeShadowRow)
    c.restore()
    return
  }
  const seed = piece.topping >= 6
  const width = piece.radius * (seed ? 1.4 : 1)
  const radius = width * (2.1 + height * 0.024)
  c.globalAlpha = (1 - height / 90) ** 2
  if (height < 24) {
    c.save()
    c.globalAlpha *= 1 - height / 24
    c.globalAlpha *= seed ? 0.27 : 0.29
    c.scale(1, -0.49)
    c.translate(0, -foot - height)
    drawTopping(c, piece, food, 2, true)
    c.restore()
    // The darkest part is tucked under the low end of the fruit.
    // Feather it into the reflection on both sides of the contact.
    c.save()
    c.translate(piece.contactX, -0.45)
    c.scale(width * 1.23, piece.radius * 0.39)
    const contact = c.createRadialGradient(0, 0, 0, 0, 0, 1)
    contact.addColorStop(0, '#0b0104fa')
    contact.addColorStop(0.45, '#230b0cba')
    contact.addColorStop(1, '#350f0800')
    c.globalAlpha *= (1 - height / 24) ** 2
    c.fillStyle = contact
    c.fillRect(-1, -1, 2, 2)
    c.restore()
  }
  c.translate(height * 0.23 + 4, 0)
  c.scale(1, 0.25 + 0.003 * height)
  const shade = c.createRadialGradient(0, 0, 0, 0, 0, radius)
  shade.addColorStop(0, '#130806eb')
  shade.addColorStop(0.45, '#140c0a99')
  shade.addColorStop(1, '#120a0800')
  c.fillStyle = shade
  c.fillRect(-radius, -radius, 2 * radius, 2 * radius)
  c.restore()
}

// Reflections travel across exposed syrup, behind the beans and corn.
// These contours are registered to the 800-unit empty bowl.
const syrupSurface = new Path2D(`
  M282 502 Q312 477 399 485 Q476 481 517 501 Q432 519 282 502 Z
  M332 506 Q351 486 373 506 Z
  M357 492 Q368 477 379 488 Q385 487 393 497 L368 497 370 492 Z
  M392 493 Q405 475 424 492 Z
  M427 496 Q443 477 458 496 Z
  M448 507 Q456 496 467 501 Q474 481 489 498 Q499 497 501 506 Z
`)

function ripples(c, x, elapsed) {
  c.save()
  c.clip(syrupSurface, 'evenodd')
  c.translate(x, 494)
  c.lineCap = 'round'
  for (const delay of [0, 0.14]) {
    const age = elapsed - delay
    if (age < 0) continue
    const radius = 15 + 83 * Math.sqrt(age)
    for (let i = 0; i < 12; i++) {
      const start = (i * tau) / 12 + delay + 0.03 * Math.sin(5 * i)
      const length = 0.39 + 0.09 * Math.cos(i * 1.8)
      c.beginPath()
      for (let j = 0; j <= 9; j++) {
        const a = start + (length * j) / 9
        const r = radius + 3 * Math.sin(5 * a - age * 8) + 1.8 * Math.cos(9 * a + age * 11)
        c.lineTo(r * Math.cos(a), r * Math.sin(a) * 0.16 + 0.6 * Math.sin(16 * a))
      }
      c.globalAlpha = clamp(1.05 - age) * (0.66 + 0.31 * Math.cos(i * 4 + age * 11))
      c.strokeStyle = '#57061f99'
      c.lineWidth = 2.6
      c.stroke()
      c.strokeStyle = '#fff1cacc'
      c.lineWidth = 0.87
      c.stroke()
    }
  }
  c.restore()
}

// Two folds of syrup with rounded, curling jets. The translucent far
// sheet rises first and collapses behind the lower, denser front wave.
const farSplash = new Path2D(`
  M-31 0 C-37 -7 -29 -12 -43 -20 C-48 -24 -42 -28 -39 -23
  C-31 -11 -15 -9 -22 -27 C-29 -39 -22 -41 -21 -34
  C-19 -15 -7 -12 -5 -20 C-2 -36 4 -23 8 -32
  C11 -38 6 -45 11 -46 C18 -47 12 -32 12 -29
  C11 -11 22 -14 23 -21 C25 -29 29 -25 28 -21
  C25 -9 34 -16 41 -28 C45 -35 50 -28 44 -25
  C31 -18 39 -7 26 0 Q0 5 -31 0 Z
`)
const nearSplash = new Path2D(`
  M-31 0 C-39 -6 -44 -13 -39 -14 C-34 -16 -36 -8 -29 -8
  Q-23 -7 -25 -13 C-27 -19 -22 -18 -21 -14
  C-18 -4 -5 -2 -10 -17 C-12 -25 -6 -25 -6 -19
  C-7 -8 1 -5 9 -12 C16 -18 14 -6 21 -10
  C28 -13 25 -27 31 -24 C36 -21 27 -16 30 -11
  C34 -6 38 -16 41 -13 C45 -8 34 -10 29 0 Q5 11 -31 0 Z
`)

// Keep the far wave a little further out of focus than the near one.
function splashWaves() {
  const tile = document.createElement('canvas')
  tile.width = 300
  tile.height = 180
  const c = tile.getContext('2d')
  const waves = tile.cloneNode().getContext('2d')
  waves.canvas.height *= 2
  for (const [index, fold] of [farSplash, nearSplash].entries()) {
    const near = index === 1
    c.clearRect(0, 0, 300, 180)
    c.save()
    c.scale(3, 3)
    c.translate(50, 50)
    const syrup = c.createLinearGradient(0, near ? -25 : -46, 0, 6)
    syrup.addColorStop(0, '#ff875ab3')
    syrup.addColorStop(0.39, '#e41f49a3')
    syrup.addColorStop(0.83, near ? '#8a0520ed' : '#b50c37c2')
    syrup.addColorStop(1, '#ffb39359')
    c.fillStyle = syrup
    c.fill(fold)
    c.clip(fold)
    const unit = art.empty.width / 800
    c.globalAlpha *= 0.37
    c.drawImage(art.empty, 350 * unit, 478 * unit, 84 * unit, 25 * unit, -50, -48, 100, 55)
    c.globalAlpha = 1
    const rim = c.createLinearGradient(-30, -28, 12, 0)
    rim.addColorStop(0, '#ffdebca3')
    rim.addColorStop(0.45, '#ffbaa747')
    rim.addColorStop(0.65, '#ffddb876')
    rim.addColorStop(1, '#ff705500')
    c.strokeStyle = rim
    c.lineWidth = 2.1
    c.stroke(fold)
    const beads = near
      ? [[-39, -12], [-9, -21], [30, -22]]
      : [[-42, -23], [-24, -36], [11, -44], [45, -29]]
    for (const [dx, dy] of beads) {
      oval(c, dx, dy, 1.85, 2.3, '#b10734c9')
      oval(c, dx - 0.65, dy - 1, 0.91, 0.53, '#fffbe7', -0.6)
    }
    c.restore()
    waves.filter = near ? 'blur(0.9px)' : 'blur(1.55px)'
    waves.drawImage(tile, 0, index * 180)
  }
  return waves.canvas
}

function syrupSplash(c, x, elapsed, waves) {
  if (elapsed > 1.25) return
  ripples(c, x, elapsed)
  for (let i = 0; i < 2; i++) {
    const age = i ? (elapsed - 0.043) / 0.57 : elapsed / 0.49
    if (age <= 0 || age >= 1) continue
    const rise = Math.sin(Math.PI * Math.sqrt(age))
    c.save()
    c.translate(x, i ? 497 : 492)
    c.transform(0.57 + 0.58 * Math.sqrt(age), 0, 0.13 * Math.sin(age * 6), rise, 0, 0)
    c.globalAlpha = clamp(rise * 4)
    oval(c, 1, 2, 33, 4.5, '#8a092952')
    c.drawImage(waves, 0, i * 180, 300, 180, -50, -50, 100, 60)
    c.restore()
  }
}

// Bake the curved highlight and transmitted light once per syrup colour.
function droplets() {
  const atlas = document.createElement('canvas')
  atlas.width = 96
  atlas.height = 32
  const c = atlas.getContext('2d')
  const colors = ['#b40738', '#e59424', '#e5c794']
  for (const color of colors) {
    const body = c.createRadialGradient(15, 14, 1, 16, 16, 14)
    body.addColorStop(0, color + '7e')
    body.addColorStop(0.6, color + 'e6')
    body.addColorStop(0.83, color + 'ba')
    body.addColorStop(1, '#ffeeb100')
    oval(c, 16, 16, 14, 13, body)
    oval(c, 12, 9, 4.6, 2.5, '#fffde9cc', -0.45)
    oval(c, 21, 24, 4, 1.5, '#ffefc182', -0.45)
    c.translate(32, 0)
  }
  return atlas
}

function spray(drops, x, y, final) {
  const count = final ? 56 : 48
  const flavor = final || x < 375 ? 0 : 1
  for (let i = 0; i < count; i++) {
    const angle = random(-3.35, 0.22)
    const speed = random(85, final ? 470 : 620)
    const clear = final ? i % 5 === 0 : i % 3 !== 0
    drops.push({
      x: x + random(-17, 17),
      y: y + random(-5, 3),
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 50,
      size: random(0.75, final ? 3.4 : 2.7),
      life: random(0.4, 1.05),
      syrup: clear ? 2 : flavor,
      strand: final && !clear && speed > 240 && Math.sin(angle) < -0.36,
      age: 0,
    })
  }
}

// Thick rose syrup stretches behind the quickest drops, pinches in the
// middle and breaks away from the crown. Work in the drop's flight time
// so the filaments stay attached through the last hit's slow motion.
function syrupStrand(c, d) {
  const dx = d.vx * d.age
  const dy = d.y - 492
  const length = Math.hypot(dx, dy)
  if (length < 5 || dy >= 0) return
  const pull = 1 - T.MathUtils.smoothstep(d.age, 0.047, 0.075 + d.size * 0.019)
  if (!pull) return
  c.save()
  c.translate(d.x - dx, 492)
  c.rotate(Math.atan2(dy, dx))
  c.scale(length, Math.max(1.5, d.size) * pull)
  const bend = dx / length
  const syrup = c.createLinearGradient(0, 0, 1, 0)
  syrup.addColorStop(0, '#cd0d3917')
  syrup.addColorStop(0.28, '#a50032ba')
  syrup.addColorStop(0.67, '#ed31599e')
  syrup.addColorStop(1, '#bb0b36da')
  c.fillStyle = syrup
  c.beginPath()
  c.moveTo(0, -2)
  c.bezierCurveTo(0.34, -0.32 - bend, 0.8, -0.48 - bend, 1, -0.65)
  c.lineTo(1, 0.67)
  c.bezierCurveTo(0.76, 0.21 - bend, 0.4, 0.61 - bend, 0, 2.2)
  c.fill()
  c.fillStyle = '#ffedcaaa'
  c.beginPath()
  c.moveTo(0.18, -1.15 - 0.42 * bend)
  c.quadraticCurveTo(0.35, -1 - bend, 0.73, -0.46 - 0.61 * bend)
  c.quadraticCurveTo(0.36, -0.41 - bend, 0.18, -1.15 - 0.42 * bend)
  c.fill()
  c.restore()
}

function drawSpray(c, drops, dt, atlas) {
  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i]
    d.age += dt
    d.life -= dt
    d.x += d.vx * dt
    d.y += d.vy * dt
    d.vy += 1130 * dt
    if (d.life <= 0 || d.y > 610) {
      drops.splice(i, 1)
      continue
    }
    c.save()
    c.globalAlpha = clamp(d.life * 4)
    if (d.strand && d.age < 0.14) syrupStrand(c, d)
    const speed = Math.hypot(d.vx, d.vy)
    const r = d.size
    const length = r * (1 + speed * 0.0011)
    c.translate(d.x, d.y)
    c.rotate(Math.atan2(d.vy, d.vx))
    c.drawImage(atlas, d.syrup * 32, 0, 32, 32, -length, -r, 2 * length, 2 * r)
    c.restore()
  }
}

function dewDrop(c, x, y, r, stretch) {
  c.save()
  c.translate(x, y)
  c.scale(r, r * stretch)
  oval(c, 0.14, 0.32, 1.03, 0.99, '#03262755')
  const lens = c.createRadialGradient(0.19, 0.67, 0, 0, 0, 1.05)
  lens.addColorStop(0, '#c3fbeec9')
  lens.addColorStop(0.51, '#63e4e039')
  lens.addColorStop(0.91, '#0524336b')
  lens.addColorStop(1, '#aaffef59')
  oval(c, 0, 0, 1, 1, lens)
  oval(c, -0.39, -0.57, 0.33, 0.16, '#fff9dced', -0.53)
  c.restore()
}

// Bake fine condensation against the bowed ceramic. A few heavier
// droplets slip down the ridges with the vibration of each strike.
function condensation() {
  const c = document.createElement('canvas').getContext('2d')
  c.canvas.width = 840
  c.canvas.height = 225
  c.scale(3, 3)
  c.translate(-260, -500)
  for (let i = 0; i < 165; i++) {
    const x = random(275, 525)
    const side = ((x - 400) / 125) ** 2
    const y = random(519 - 9 * side, 568 - 39 * side)
    dewDrop(c, x, y, 0.22 + 1.48 * Math.random() ** 5, random(1, 1.42))
  }
  return c.canvas
}

function backdrop(c, span, drift, plate) {
  // Reframe the hawker centre independently of the table. Anchor the
  // background at diner height so the lanterns stay in the wide shot.
  if (span > 800) {
    const edge = (span - 800) / 2
    c.drawImage(art.empty, -edge, -0.6 * edge, span, span)
    c.save()
    const table = new Path2D()
    table.moveTo(-edge, 497)
    table.quadraticCurveTo(100 - edge / 2, 482, 200, 474)
    table.quadraticCurveTo(400, 455, 600, 474)
    table.quadraticCurveTo(700 + edge / 2, 483, 800 + edge, 498)
    table.lineTo(800 + edge, 800)
    table.lineTo(-edge, 800)
    table.closePath()
    c.clip(table)
    // Only extend the wet laminate outside the bowl.
    const px = plate.width / 4
    c.drawImage(plate, 0, 0, px, plate.height, -edge, 0, edge + 201, 800)
    c.drawImage(plate, px * 3, 0, px, plate.height, 599, 0, edge + 201, 800)
    c.drawImage(plate, px, 0, px * 2, plate.height, 200, 0, 400, 800)
    c.restore()
    if (plate === art.ice) {
      c.save()
      c.clip(sundae)
      c.drawImage(plate, 0, 0, 800, 800)
      c.restore()
    }
  } else {
    c.drawImage(plate, 0, 0, 800, 800)
  }
  c.save()
  c.globalCompositeOperation = 'screen'
  const sun = c.createRadialGradient(259 + drift, 184, 0, 259 + drift, 184, 250)
  sun.addColorStop(0, '#ffe5b667')
  sun.addColorStop(1, '#ffb15f00')
  c.fillStyle = sun
  c.fillRect(0, 0, 540, 500)
  c.restore()
}

function glint(c, x, y, size) {
  const halo = c.createRadialGradient(x, y, 0, x, y, size)
  halo.addColorStop(0, '#fffef7')
  halo.addColorStop(0.18, '#ffe6ae8f')
  halo.addColorStop(1, '#ffd68300')
  c.fillStyle = halo
  c.fillRect(x - size, y - size, size * 2, size * 2)
  oval(c, x, y, size * 0.85, 0.55, '#fff7ddca', -0.2)
  oval(c, x, y, 0.42, size * 0.48, '#fff7ddca', -0.2)
}

export function ice() {
  const tile = document.createElement('canvas')
  tile.width = 930
  tile.height = 858
  const layer = tile.getContext('2d')
  const shell = tile.cloneNode().getContext('2d')
  const atlas = flakes()
  const syrup = droplets()
  const waves = splashWaves()
  const food = toppings()
  const dew = condensation()
  const core = crushedIce(tile)
  const outline = silhouette()
  let cells = fractureMap(layer)
  let hits = 0
  let melt = 0
  let splashX
  let last
  let elapsed = 8
  let reset = 1
  const pieces = []
  const drops = []

  return (view) => {
    const { c, w, h, x, y, t, dt, pressed, held, hint } = view
    elapsed += dt
    reset += dt
    const finished = hits === 8
    const kick = Math.exp(-elapsed * 8) * (finished ? 2 : 1)
    const drift = 4 * Math.sin(t * 1.4)
    const size = Math.max(h / 762, Math.min(w / 357, h / 459))
    const zoom = size * (1.025 + 0.023 * Math.sin(0.9 * t) + 0.042 * kick + (0.042 * hits) / 8)
    const pan = drift + 4.3 * kick * Math.sin(44 * elapsed)
    // Follow the sinking crown just enough to keep the wet table in
    // frame on wide screens as the camera pushes in.
    const slide = hits ? hits - Math.exp(-elapsed * 6) : 0
    const lift = 2.2 * Math.cos(t * 1.7) + kick * 7 * Math.cos(32 * elapsed) - 2.5 * slide * clamp(w / h - 0.7)
    const px = 400 + (x - w / 2) / zoom - pan
    const py = 400 + (y - h / 2) / zoom - lift
    const onIce = Math.hypot((px - 400) * 1.08, py - 385) < 171
    const swiping = held && (!last || Math.hypot(px - last.x, py - last.y) > 34)
    if (finished && pressed) {
      hits = 0
      melt = 0
      last = { x: px, y: py }
      reset = 0
      elapsed = 8
      cells = fractureMap(layer)
      pieces.length = drops.length = 0
    } else if (!finished && onIce && (pressed || swiping)) {
      last = { x: px, y: py }
      elapsed = 0
      hits++
      const shape = slump(melt)
      const broken = fracture(
        cells,
        400 + (px - 400) / shape.width,
        490 + (py - 490 - shape.sink) / shape.height,
        hits,
      )
      for (const [index, cell] of broken.entries()) {
        settleCell(cell, shape)
        const piece = chip(cell, px, py, hits === 8)
        const landing = toppingLandings[hits]?.[index]
        if (landing) spillTopping(piece, landing, shape)
        pieces.push(piece, chip(cell, px, py, hits === 8, true))
      }
      // Carve the same surface through the last mouthful. Keep surviving
      // cells in the original image space until the tap that releases them.
      if (hits < 8) {
        redrawIce(layer, shell, core, cells, outline, hits, atlas, food)
        splashX = clamp(px, 338, 462)
      }
      if (hits === 7) {
        const live = cells.filter((cell) => !cell.gone)
        const centre = live.reduce((sum, cell) => sum + cell.x, 0) / live.length
        splashX = clamp(400 + (centre - 400) * shape.width, 338, 462)
      }
      const epicentre = broken[Math.floor(broken.length / 2)]
      if (hits === 8) {
        spray(drops, splashX, 492, true)
      } else {
        spray(drops, epicentre.x, epicentre.y, false)
      }
      view.tone?.(135 + hits * 24, 52, 0.14)
      view.tone?.(1000 + hits * 150, 415 + hits * 19, 0.12)
    }
    if (!held) last = null
    c.save()
    c.translate(w / 2, h / 2)
    c.scale(zoom, zoom)
    c.rotate(0.006 * Math.sin(t * 0.7) + 0.009 * kick * Math.sin(elapsed * 40))
    c.translate(pan - 400, lift - 400)
    backdrop(c, w / size + 28, drift * 3, hits ? art.empty : art.ice)
    c.drawImage(dew, 260, 500, 280, 75)
    dewDrop(c, 314, 518 + 3.3 * slide, 2.05, 1.32 + 0.25 * kick)
    dewDrop(c, 457, 532 + 2.9 * slide, 1.85, 1.46 + 0.36 * kick)
    c.save()
    if (hits && hits < 8) {
      melt = mix(melt, clamp((hits - 3) / 3), 1 - Math.exp(-9 * dt))
      const { width, height, sink } = slump(melt)
      if (hits >= 4 && elapsed < 1.1) ripples(c, splashX, elapsed)
      c.translate(400, 490 + sink)
      c.scale(width, height)
      c.translate(-400, -490)
      c.drawImage(tile, 250, 230, 310, 286)
    }
    if (hits === 8) syrupSplash(c, splashX, elapsed, waves)
    c.globalCompositeOperation = 'lighter'
    for (let i = 0; i < cells.length; i += 3) {
      const cell = cells[i]
      if (cell.gone || (hits >= 4 && layer.isPointInPath(submerged[hits - 4], cell.x, cell.y))) continue
      const sparkle = Math.sin(t * 3.5 + i * 37.1)
      if (sparkle > 0.984) glint(c, cell.x, cell.y, (10 * (sparkle - 0.984)) / 0.016)
    }
    if (reset < 0.32) {
      c.globalAlpha = 0.72 * (1 - reset / 0.32)
      c.fillStyle = '#ffc36b'
      c.fillRect(-w / zoom, 0, 800 + (2 * w) / zoom, 800)
    }
    c.restore()

    // Brief hit stop, followed by a longer slow-motion final burst.
    const step = dt * mix(0.31, 1, T.MathUtils.smoothstep(elapsed, 0.03, hits === 8 ? 0.65 : 0.27))
    for (let i = pieces.length - 1; i >= 0; i--) {
      const s = pieces[i]
      updatePiece(s, step)
      if (s.topping < 0 && (s.position.z >= 540 || s.age >= 1.95 || s.position.y > 846)) pieces.splice(i, 1)
    }
    for (const s of pieces) if (s.impact) syrupStain(c, s)
    for (const s of pieces) contactShadow(c, s, food, atlas)
    pieces.sort((a, b) => a.position.z - b.position.z)
    for (const s of pieces) drawChip(c, s, atlas, food)
    drawSpray(c, drops, step, syrup)
    c.restore()
    if (hits === 8 && elapsed < 1.4) {
      // A pulse of frost on the lens when the last spoonful lands.
      c.save()
      c.translate(w / 2, h / 2)
      c.scale(w, h)
      const frost = c.createRadialGradient(0, 0, 0.28, 0, 0, 0.65)
      frost.addColorStop(0, '#7fdfff00')
      frost.addColorStop(0.61, '#a7efff6b')
      frost.addColorStop(1, '#efffffec')
      c.globalAlpha = Math.sin(Math.PI * Math.sqrt(elapsed / 1.4))
      c.fillStyle = frost
      c.fillRect(-0.5, -0.5, 1, 1)
      c.restore()
    }
    hint(
      hits === 8
        ? 'Brain freeze! Tap for another bowl.'
        : 'Tap or swipe the ice  ·  ' + hits + ' / 8',
    )
  }
}
