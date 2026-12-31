/* Notifications. The original asked the browser to show them; here the background part shows them through Windows, so they also come
   while the window is closed. The screens find this under the name they expect. */
window.Notification = class { static permission = 'granted'; static requestPermission = async () => 'granted'; constructor(title, o) { window.planner.notify(String(title), String(o?.body ?? '')); } };
