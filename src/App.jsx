import { Observer, useLocalObservable } from 'mobx-react-lite';
import { useCallback } from 'react';
import store from './store';
import apis from './apis'
import { useEffectOnce } from 'react-use';
import { CenterXY } from './components'
import { Button } from 'antd-mobile';
import Router from './router.jsx'
import NativeBridge from './utils/NativeBridge'

function App() {
  const local = useLocalObservable(() => ({
    isError: false,
  }));
  const biu = useCallback((async () => {
    store.app.setBoot(true)
    try {
      const resp = await apis.boot();
      if (resp.code !== 0) {
        local.isError = true
        console.log(resp, '启动失败')
      } else {
        resp.data.list.forEach(template => {
          store.setTemplate(template._id, template)
          if (template.name) {
            store.setTemplate(template.name, template)
          }
        })
        if (store.user.access_token) {
          const resp_profile = await apis.getProfile()
          if (resp_profile) {
            store.user.setInfo(resp_profile.data.item)
          }
        }
      }
    } catch (e) {
      console.log(e)
      local.isError = true
    }
    store.app.setBoot(false)
  }), [local])
  useEffectOnce(() => {
    biu();
    window.NativeBridge = NativeBridge;
    window.addEventListener('online', () => {
      if (local.isError) {
        local.isError = false
        biu()
      }
    })
    window.addEventListener('orientationchange', () => {
      store.app.setOrientation(window.screen.orientation.angle)
    })
    window.addEventListener('resize', () => {
      store.app.setDirection(window.innerWidth > window.innerHeight ? 'landscape' : 'portrait')
    })
  })
  return (
    <Observer>{() => {
      if (store.app.isBooting) {
        return <CenterXY style={{
          position: 'fixed',
          top: 0,
          bottom: 0,
          left: 0,
          right: 0,
          height: '100vh',
          backgroundImage: `url(/${AppName}/logo.png)`,
          backgroundPosition: 'center',
          backgroundSize: 'cover',
        }}>

        </CenterXY>
      } else if (local.isError) {
        return <CenterXY>
          <Button
            style={{ width: 150 }}
            type="primary"
            onClick={() => {
              store.user.setAccessToken('');
              store.user.setRefreshToken('');
              biu();
              local.isError = false;
            }}
          >
            {navigator.onLine ? '点击重试' : '您处于离线状态'}
          </Button>
        </CenterXY>
      } else {
        return <Router />
      }
    }}</Observer>
  );
}

export default App;
