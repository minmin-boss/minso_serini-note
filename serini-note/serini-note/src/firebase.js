import { initializeApp } from 'firebase/app'
import { getAuth, GoogleAuthProvider } from 'firebase/auth'
import { getFirestore } from 'firebase/firestore'

// 웹 앱용 공개 설정값입니다 (비밀번호가 아님). 실제 접근 권한은 Firestore 보안 규칙이 막습니다.
const app = initializeApp({
  apiKey: 'AIzaSyDOLeK4zfYAbshVcXEzAlTxy_pbukv8Ow4',
  authDomain: 'our-minso-tax-project.firebaseapp.com',
  projectId: 'our-minso-tax-project',
  appId: '1:474775564385:web:4eaeacabe5266494efba20',
})

export const auth = getAuth(app)
export const db = getFirestore(app)
export const googleProvider = new GoogleAuthProvider()
googleProvider.setCustomParameters({ prompt: 'select_account' })

// 처음 로그인하면 자동으로 관리자가 되는 이메일
export const FIRST_ADMINS = ['minminmin7360@gmail.com']
