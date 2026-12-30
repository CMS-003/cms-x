import { store } from "@/global.js";
import { Observer } from "mobx-react-lite";
import { FullHeight, FullHeightFix } from "@/components";

export default function SafeArea({
  height = '100%',
  top = 'env(safe-area-inset-top)',
  bot = 'env(safe-area-inset-bottom)',
  topBGC = 'transparent',
  botBGC = 'transparent',
  children,
}) {
  return <Observer>{() => (
    <FullHeight style={{
      position: 'relative',
      width: '100%',
      height,
      boxSizing: 'border-box',
    }}>
      <FullHeightFix className="safe-area-top" style={{ paddingTop: top, background: topBGC, }} />
      <div style={{ flex: 1, display: 'flex', overflow: 'auto', flexDirection: 'column' }}>
        {children}
      </div>
      <FullHeightFix
        className="safe-area-bottom"
        data-auto-bot={bot === 'env(safe-area-inset-bottom)' ? '1' : undefined}
        style={{ paddingBottom: bot, backgroundColor: botBGC }}
      />
    </FullHeight>
  )}</Observer>
}