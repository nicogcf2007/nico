/**
 * Fondo base: azul casi negro con una luz fría muy tenue arriba. La escena 3D
 * (estrellas, nebulosa y sistema solar) está en components/Cosmos, montada desde PageContent.
 */
const Background = () => (
  <div
    className="pointer-events-none fixed inset-0 z-0"
    aria-hidden="true"
    style={{ background: 'radial-gradient(120% 85% at 65% 0%, #101530 0%, #080a18 45%, #04050b 85%)' }}
  />
);

export default Background;
