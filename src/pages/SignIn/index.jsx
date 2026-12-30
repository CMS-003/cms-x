import { useEffect, useRef } from "react";
import styled from "styled-components";
import { Observer, useLocalObservable } from "mobx-react-lite";
import { apis, store, useRouter } from '@/global.js';
import { Input, List, } from "antd-mobile";
import { Acon, SafeArea, AlignCenter, FullHeight, FullHeightAuto, FullHeightFix } from '@/components';

const Btn = styled.div`
  background-color: #62cff3;
  padding: 8px 10px;
  color: white;
  border-radius: 5px;
  font-size: 14px;
  flex: 1;
  text-align: center;
  margin-top: 15px;
`

export default function SignIn() {
  const router = useRouter();
  const formRef = useRef(null);
  const lastManualAt = useRef(0);
  const autoSubmitted = useRef(false);
  const local = useLocalObservable(() => ({
    loading: false,
    type: 'account',
    account: '',
    value: '',
  }))

  const doLogin = async () => {
    if (local.loading || !local.account || !local.value) return;
    local.loading = true;
    try {
      const resp = await apis.signIn({
        type: local.type,
        account: local.account,
        value: local.value,
      });
      if (resp.code === 0) {
        store.user.setAccessToken(resp.data.access_token)
        store.user.setRefreshToken(resp.data.refresh_token)
        const resp_profile = await apis.getProfile();
        if (resp_profile.code === 0) {
          store.user.setInfo(resp_profile.data.item)
          router.backView()
        }
      }
    } catch (e) {

    } finally {
      local.loading = false
      autoSubmitted.current = false
    }
  }

  /**
   * 直接读原生 input 的值同步到 MobX，绕开 iOS 自动填充时 React onChange 丢失的问题。
   * 系统填充是一次性写入整段字符串（或两字段同时从空变非空），手动逐字输入每次只多 1 个字符；
   * 借此区分「自动填充」与「手动输入」，只在填充完成后自动提交，避免手动输到一半就跳登录。
   */
  const syncFromDom = () => {
    const form = formRef.current;
    if (!form) return;
    const accEl = form.querySelector('input[name="account"]');
    const pwdEl = form.querySelector('input[name="password"]');
    const prevAcc = local.account;
    const prevPwd = local.value;
    const acc = accEl ? accEl.value : prevAcc;
    const pwd = pwdEl ? pwdEl.value : prevPwd;
    local.account = acc;
    local.value = pwd;

    const bulkFill = (!prevAcc && !prevPwd && !!acc && !!pwd)
      || (acc.length - prevAcc.length >= 4)
      || (pwd.length - prevPwd.length >= 4);
    const idleFill = Date.now() - lastManualAt.current > 1500;
    if (acc && pwd && !autoSubmitted.current && (bulkFill || idleFill)) {
      autoSubmitted.current = true;
      doLogin();
    }
  }

  useEffect(() => {
    const form = formRef.current;
    if (!form) return;
    const onNative = () => syncFromDom();
    form.addEventListener('input', onNative, true);
    form.addEventListener('change', onNative, true);
    form.addEventListener('focusout', onNative, true);
    // iOS 静默自动填充有时不派发事件，低频轮询兜底
    const timer = setInterval(() => {
      const acc = form.querySelector('input[name="account"]')?.value || '';
      const pwd = form.querySelector('input[name="password"]')?.value || '';
      if (acc !== local.account || pwd !== local.value) syncFromDom();
    }, 600);
    return () => {
      form.removeEventListener('input', onNative, true);
      form.removeEventListener('change', onNative, true);
      form.removeEventListener('focusout', onNative, true);
      clearInterval(timer);
    };
  }, [])

  return <Observer>{() => (
    <SafeArea>
      <FullHeight>
        <FullHeightFix style={{ padding: 10, alignItems: 'center' }}>
          <Acon icon="ChevronLeft"
            onClick={() => {
              router.backView();
            }}
          />
          登录
        </FullHeightFix>
        <FullHeightAuto style={{ position: 'relative' }}>
          <form
            ref={formRef}
            onPointerDown={() => { lastManualAt.current = Date.now(); }}
            onKeyDown={() => { lastManualAt.current = Date.now(); }}
            onSubmit={e => { e.preventDefault(); syncFromDom(); doLogin(); }}
            style={{ position: 'absolute', left: '50%', top: '40%', transform: 'translate(-50%,-50%)' }}
          >
            <List style={{ borderRadius: 10, overflow: 'hidden', '--border-inner': 'none', }}>
              <List.Item title="账号" style={{ marginTop: 10 }}>
                <Input name="account" autoComplete='username' autoFocus onChange={v => {
                  local.account = v;
                }} />
              </List.Item>
              <List.Item title="密码" style={{ marginBottom: 10 }}>
                <Input name="password" autoComplete='current-password' type='password' onChange={v => {
                  local.value = v;
                }} />
              </List.Item>
            </List>
            <AlignCenter>
              <Btn onClick={() => { syncFromDom(); doLogin(); }}>登录</Btn>
            </AlignCenter>
          </form>
        </FullHeightAuto>
      </FullHeight>
    </SafeArea>
  )}</Observer>
}
