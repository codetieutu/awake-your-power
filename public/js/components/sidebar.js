/**
 * Component quản lý đóng/mở và thu gọn Sidebar dùng chung
 */
export class SidebarController {
  constructor() {
    this.sidebar = document.getElementById('appSidebar');
    this.backdrop = document.getElementById('sidebarBackdrop');
    this.toggleBtn = document.getElementById('sidebarToggleBtn');
    this.mobileMenuBtn = document.getElementById('btnMobileMenu');
    this.bindEvents();
  }

  bindEvents() {
    this.toggleBtn?.addEventListener('click', () => {
      this.sidebar?.classList.toggle('collapsed');
      document.querySelector('.app-main')?.classList.toggle('expanded');
    });

    this.mobileMenuBtn?.addEventListener('click', () => {
      this.sidebar?.classList.add('show-mobile');
      this.backdrop?.classList.add('active');
    });

    this.backdrop?.addEventListener('click', () => {
      this.closeMobile();
    });
  }

  closeMobile() {
    this.sidebar?.classList.remove('show-mobile');
    this.backdrop?.classList.remove('active');
  }
}
