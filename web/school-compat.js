// Some registrar pages replace Array.prototype.some/filter/every with
// index-first callbacks. The two injected readers must run in the page's
// realm without changing its prototypes or saving a copy of page data.
export function where(items,predicate) {
  const keep=[]
  for(let i=0;i<items.length;i++){
    const value=items[i]
    if(predicate(value,i))keep.push(value)
  }
  return keep
}
export function anyItem(items,predicate) {
  for(let i=0;i<items.length;i++)if(predicate(items[i],i))return true
  return false
}

// On some Zhengfang sign-in screens every password input is hidden until
// focus. Look only at the path and presence/visibility of password controls,
// never the values. A hidden change-password dialog alone is not a login.
export function isLoginPage(doc) {
  const inputs=doc.querySelectorAll('input[type="password"]')
  if(anyItem(inputs,el=>el.getClientRects().length>0))return true
  const path=doc.location?.pathname||''
  return inputs.length>0&&/(?:^|\/)(?:login(?:[_-][\w-]+)?|slogin|sign[_-]?in|caslogin|authlogin)(?:\.[a-z0-9]+)?(?:\/|$)/i.test(path)
}

