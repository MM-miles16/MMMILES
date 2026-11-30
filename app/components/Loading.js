"use client";

import styles from "./Loading.module.css";

// Loader: three dots gliding round a soft, rounded triangle: one larger brand dot and two small
// lavender ones. Centred on a white screen (fullScreen) or inside its box (inline).
const Loading = ({ fullScreen = true, size = 48, className = "", label = "Loading" }) => (
  // data-fullscreen-loader: the floating chat bubble stays hidden while this covers the page
  <div className={`${fullScreen ? styles.fullScreenContainer : styles.inlineContainer} ${className}`} data-fullscreen-loader={fullScreen ? "" : undefined}>
    <span className={styles.loader} style={{ "--size": `${size}px` }} role="status" aria-label={label}>
      <span className={styles.dot} />
      <span className={styles.dot} />
      <span className={styles.dot} />
    </span>
  </div>
);

export default Loading;
