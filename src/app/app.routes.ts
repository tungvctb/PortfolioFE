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
// `title` là khóa trong src/app/i18n, TranslatedTitleStrategy đổi ra chữ.
export const routes: Routes = [
  // Trang công khai: không qua authGuard
  {
    path:'',
    loadComponent:() => import('./pages/public/layout/public-layout.component').then((m) => m.PublicLayoutComponent),
    children:[
      {
        path:'',
        pathMatch:'full',
        loadComponent:() => import('./pages/public/home/home.component').then((m) => m.HomeComponent),
        title:'titles.home'
      },
      {
        path:'projects',
        pathMatch:'full',
        loadComponent:() => import('./pages/public/project-list/project-list.component').then((m) => m.ProjectListComponent),
        title:'titles.publicProjects'
      },
      {
        path:'projects/:id',
        loadComponent:() => import('./pages/public/project-detail/project-detail.component').then((m) => m.ProjectDetailComponent),
        title:'titles.projectDetail'
      },
    ]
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
        title:'titles.overview'
      },
      {
        path:'projects',
        component:ProjectsComponent,
        title:'titles.projects'
      },
      {
        path:'users',
        loadComponent:() => import('./pages/users/users.component').then((m) => m.UsersComponent),
        title:'titles.users'
      },
      {
        path:'roles',
        loadComponent:() => import('./pages/roles/roles.component').then((m) => m.RolesComponent),
        title:'titles.roles'
      },
      {
        path:'skills',
        loadComponent:() => import('./pages/skills/skills.component').then((m) => m.SkillsComponent),
        title:'titles.skills'
      },
      {
        path:'experiences',
        loadComponent:() => import('./pages/experiences/experiences.component').then((m) => m.ExperiencesComponent),
        title:'titles.experiences'
      },
    ]
  },
  // auth pages
  {
    path:'signin',
    component:SignInComponent,
    title:'titles.signIn'
  },
  {
    path:'signup',
    component:SignUpComponent,
    title:'titles.signUp'
  },
  {
    path:'forgot-password',
    loadComponent:() => import('./pages/auth-pages/forgot-password/forgot-password.component').then((m) => m.ForgotPasswordComponent),
    title:'titles.forgotPassword'
  },
  {
    path:'reset-password',
    loadComponent:() => import('./pages/auth-pages/reset-password/reset-password.component').then((m) => m.ResetPasswordComponent),
    title:'titles.resetPassword'
  },
  // error pages
  {
    path:'**',
    component:NotFoundComponent,
    title:'titles.notFound'
  },
];
