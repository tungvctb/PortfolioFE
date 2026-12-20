import { Routes } from '@angular/router';
import { NotFoundComponent } from './pages/other-page/not-found/not-found.component';
import { AppLayoutComponent } from './shared/layout/app-layout/app-layout.component';
import { SignInComponent } from './pages/auth-pages/sign-in/sign-in.component';
import { SignUpComponent } from './pages/auth-pages/sign-up/sign-up.component';
import { authGuard } from './shared/guards/auth.guard';
import { OverviewComponent } from './pages/overview/overview.component';
import { ProjectsComponent } from './pages/projects/projects.component';

// Các trang mẫu của template (dashboard bán hàng, calendar, profile, form, bảng, biểu đồ,
// UI elements, invoice, blank) không còn route. File component vẫn nằm trong src/app/pages để tham khảo.
export const routes: Routes = [
  // Đường dẫn gốc dành cho trang công khai (sẽ làm sau). Tạm thời chuyển vào khu admin.
  {
    path:'',
    pathMatch:'full',
    redirectTo:'admin'
  },
  // Địa chỉ cũ của trang Project
  {
    path:'projects',
    pathMatch:'full',
    redirectTo:'admin/projects'
  },
  // khu admin: phải đăng nhập
  {
    path:'admin',
    component:AppLayoutComponent,
    canActivateChild:[authGuard],
    children:[
      {
        path:'',
        pathMatch:'full',
        component:OverviewComponent,
        title:'Tổng quan | Portfolio'
      },
      {
        path:'projects',
        component:ProjectsComponent,
        title:'Project | Portfolio'
      },
    ]
  },
  // auth pages
  {
    path:'signin',
    component:SignInComponent,
    title:'Đăng nhập | Portfolio'
  },
  {
    path:'signup',
    component:SignUpComponent,
    title:'Đăng ký | Portfolio'
  },
  {
    path:'forgot-password',
    loadComponent:() => import('./pages/auth-pages/forgot-password/forgot-password.component').then((m) => m.ForgotPasswordComponent),
    title:'Quên mật khẩu | Portfolio'
  },
  {
    path:'reset-password',
    loadComponent:() => import('./pages/auth-pages/reset-password/reset-password.component').then((m) => m.ResetPasswordComponent),
    title:'Đặt lại mật khẩu | Portfolio'
  },
  // error pages
  {
    path:'**',
    component:NotFoundComponent,
    title:'Không tìm thấy trang | Portfolio'
  },
];
