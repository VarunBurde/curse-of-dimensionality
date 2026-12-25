import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { assembly, box, loft, pin, plate, tube } from './VehicleParts';

/** Kite. A two-seat hill climber, with an enamel shell over a dark sill.
 * The shell moves on its own springs, the four uprights stay on the road. */
export class RallyCar {
  readonly group = new THREE.Group();
  private body = new THREE.Group();
  private hubs: THREE.Group[] = [];
  private wheels: THREE.Group[] = [];
  private stop = new THREE.MeshBasicMaterial({ toneMapped: false });
  private reverse = new THREE.MeshBasicMaterial({ toneMapped: false });
  private jets = new THREE.Group();

  constructor(slot: number) {
    const { add, build } = assembly(), shell = this.body,
      coat = (color: number, metalness: number, roughness: number) => new THREE.MeshStandardMaterial({ color, metalness, roughness }),
      paint = coat([0x03958e, 0xee582c, 0x5850d8][slot], .44, .23),
      gold = coat(0xffaa36, .5, .29), bone = coat(0xfff0bc, .2, .29),
      trim = coat(0x141824, .38, .36), rubber = coat(0x111219, .04, .78),
      glass = coat(0x0a2134, .74, .09), rim = coat(0xe7ad57, .7, .22),
      led = new THREE.MeshBasicMaterial({ color: 0xe4fbff, toneMapped: false }),
      flame = new THREE.MeshBasicMaterial({ color: 0x70f6ff, toneMapped: false }),
      panel = (w: number, h: number, d: number, r: number) => new RoundedBoxGeometry(w, h, d, 2, r);
    this.group.add(shell);
    shell.add(this.jets);
    // Floor, haunches, sloping bonnet, wraparound windows and roof.
    add(shell, trim, panel(1.67, .28, 3.94, .09), 0, .37);
    add(shell, paint, loft([
      [-2.03, .61, .82, .24], [-1.93, .62, .94, .32], [-1.38, .64, .99, .37],
      [-.8, .64, .944, .35], [.45, .6, .92, .335], [1.29, .58, .99, .32],
      [1.91, .52, .92, .245], [2.045, .52, .83, .19],
    ], 4.7));
    add(shell, glass, loft([
      [-1.65, .941, .755, .033], [-1.47, 1.005, .81, .10], [-.83, 1.156, .79, .286],
      [-.42, 1.169, .8, .32], [.27, 1.16, .792, .302], [1.06, .93, .76, .092], [1.18, .87, .715, .051],
    ], 3.5));
    add(shell, paint, panel(1.33, .083, 1.22, .04).rotateX(.008), 0, 1.472, -.285);
    add(shell, trim, panel(.48, .092, .43, .04), 0, 1.522, -.11);
    add(shell, trim, panel(.64, .075, .4, .028).rotateX(.113), 0, .931, 1.39);
    // Rear valance, thin brake bar, diffuser and a suspended wing.
    add(shell, trim, panel(1.787, .274, .147, .053), 0, .66, -2.001);
    add(shell, this.stop, box(1.55, .023, .022), 0, .715, -2.075);
    add(shell, trim, panel(1.87, .206, .32, .05), 0, .316, -1.91);
    add(shell, gold, box(1.72, .026, .069), 0, .413, -2.069);
    add(shell, trim, panel(1.955, .079, .365, .033).rotateX(.113), 0, 1.118, -1.847);
    add(shell, gold, box(1.9, .024, .036), 0, 1.143, -2.027);
    for (let i = -3; i <= 3; i++) add(shell, trim, box(.032, .118, .31).rotateX(.29), i * .148, .202, -1.924);
    add(shell, trim, panel(1.71, .204, .094, .037), 0, .583, 2.007);
    add(shell, rubber, panel(1.83, .18, .19, .04), 0, .354, 1.978);
    add(shell, gold, panel(1.88, .044, .34, .018), 0, .22, 1.93);
    // Paired chevrons make the tail readable even with the lamps off.
    for (const s of [-1, 1]) {
      add(shell, bone, box(.19, .037, .02).rotateZ(s * .52), s * .074, .613, -2.081);
      add(shell, gold, box(.125, .036, .02).rotateZ(s * .52), s * .045, .546, -2.081);
      add(shell, this.stop, panel(.529, .047, .029, .011), s * .571, .676, -2.083);
      add(shell, this.stop, panel(.299, .037, .029, .011), s * .685, .593, -2.083);
      add(shell, this.stop, box(.051, .112, .029).rotateZ(-s * .34), s * .83, .633, -2.083);
      add(shell, this.reverse, box(.167, .027, .02), s * .411, .593, -2.083);
      add(shell, gold, box(.055, .29, .2).rotateX(-.41), s * .568, .978, -1.801);
      add(shell, paint, plate([[-2.04, 1.026], [-2.04, 1.218], [-1.65, 1.141], [-1.65, 1.024]], s * .976, .033));
      add(shell, rim, new THREE.CylinderGeometry(.093, .097, .18, 18).rotateX(Math.PI / 2), s * .683, .303, -2.036);
      add(shell, rubber, new THREE.CylinderGeometry(.077, .077, .18, 18).rotateX(Math.PI / 2), s * .683, .303, -2.046);
      add(this.jets, flame, new THREE.ConeGeometry(.086, .495, 12).rotateX(-Math.PI / 2), s * .683, .303, -2.34);
      add(shell, led, panel(.503, .055, .052, .02).rotateZ(.077 * s), s * .555, .61, 2.052);
      for (let i = 0; i < 3; i++) add(shell, led, box(.064, .04, .042), s * (.565 + .09 * i), .537, 2.05);
      add(shell, gold, box(.432, .018, .944).rotateX(.177), s * .579, .843, 1.416);
      add(shell, trim, tube([[s * .762, .932, 1.046], [s * .71, 1.25, .643], [s * .619, 1.456, .235]], .043));
      add(shell, paint, tube([[s * .761, .982, -1.545], [s * .701, 1.253, -1.123], [s * .613, 1.469, -.821]], .065));
      add(shell, trim, tube([[s * .805, .945, -.341], [s * .792, 1.209, -.337], [s * .645, 1.463, -.303]], .055));
      add(shell, trim, box(.22, .047, .096), s * .83, 1.02, .593);
      add(shell, gold, panel(.213, .114, .213, .047), s * .976, 1.05, .595);
      add(shell, trim, box(.143, .058, .013), s * .977, 1.05, .484);
      add(shell, trim, panel(.143, .163, 1.91, .046), s * .896, .29, -.022);
      add(shell, gold, plate([[-.95, .67], [-.95, .84], [.937, .465], [.903, .356]], s * .935, .023));
      add(shell, bone, plate([[-.749, .574], [-.749, .626], [.646, .381], [.574, .343]], s * .94, .026));
      add(shell, trim, box(.048, .04, .185), s * .9, .836, -.353);
      for (let i = 0; i < 3; i++) add(shell, trim, box(.042, .147, .064).rotateX(-.38), s * .969, .679, -.72 + i * .11);
      for (const axle of [-1, 1]) {
        const z = 1.269 * axle, hub = new THREE.Group(), wheel = new THREE.Group();
        this.group.add(hub);
        hub.position.set(s * .921, .37, z);
        hub.add(wheel);
        this.hubs.push(hub);
        this.wheels.push(wheel);
        add(shell, rubber, pin(.424, .137, 32), s * .941, .375, z);
        add(shell, paint, new THREE.TorusGeometry(.444, .055, 8, 30, Math.PI).rotateY(Math.PI / 2), s * .999, .376, z);
        add(shell, rubber, box(.253, .261, .039).rotateX(.12), s * .929, .263, z - .419);
        add(wheel, rubber, pin(.373, .292, 40));
        add(wheel, rim, new THREE.TorusGeometry(.254, .022, 8, 32).rotateY(Math.PI / 2), s * .151);
        add(wheel, trim, pin(.235, .306, 32));
        add(wheel, rim, pin(.086, .349, 16));
        for (let i = 0; i < 10; i++) {
          const a = i * Math.PI / 5;
          add(wheel, rim, box(.034, .195, .033).rotateX(.13).translate(s * .159, .157, 0).rotateX(a));
          add(wheel, rubber, box(.238, .018, .054).translate(0, .368, 0).rotateX(a));
        }
      }
    }
    build();
  }

  pose(dt: number, speed: number, steer: number, reverse: boolean, braking: boolean, boost: boolean, lean: number, pull: number, squat: number): void {
    this.stop.color.setHex(braking ? 0xff3926 : 0xe4121a).multiplyScalar(braking ? 3 : 1);
    this.reverse.color.setHex(reverse ? 0xf4ffff : 0x381c1f);
    this.jets.visible = boost;
    this.body.position.y = squat * .67;
    this.body.rotation.set(-pull * .002, 0, lean);
    for (let i = 0; i < this.wheels.length; i++) {
      const hub = this.hubs[i];
      hub.rotation.y = hub.position.z > 0 ? steer : 0;
      this.wheels[i].rotation.x += dt * speed * (reverse ? -1 : 1) / .37;
    }
  }

  dispose(): void {
    const materials = new Set<THREE.Material>();
    this.group.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        materials.add(o.material);
      }
    });
    materials.forEach((m) => m.dispose());
  }
}
