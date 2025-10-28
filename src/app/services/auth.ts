import { Injectable } from '@angular/core';
import { Firestore, collection, addDoc, query, where, getDocs, doc, getDoc, setDoc } from '@angular/fire/firestore';
import { Auth as FirebaseAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, User } from '@angular/fire/auth';
import { BehaviorSubject, Observable } from 'rxjs';

export interface UserData {
  uid: string;
  contactNumber: string;
  email: string;
  fullName: string;
  password: string;
  passwordConfirmation: string;
  profilePicture?: string;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private currentUserSubject = new BehaviorSubject<UserData | null>(null);
  public currentUser$ = this.currentUserSubject.asObservable();

  constructor(
    private firestore: Firestore,
    private auth: FirebaseAuth
  ) {
  }

  async registerUser(userData: Omit<UserData, 'uid'>): Promise<{ success: boolean; message: string; uid?: string }> {
    try {

      const userCredential = await createUserWithEmailAndPassword(
        this.auth,
        userData.email,
        userData.password
      );

      const uid = userCredential.user.uid;


      const userDataWithUid: UserData = {
        ...userData,
        uid: uid
      };

      // Use setDoc with doc() to create a document with UID as the document ID
      const userDocRef = doc(this.firestore, 'Registerd', uid);
      await setDoc(userDocRef, userDataWithUid);


      await signOut(this.auth);


      localStorage.removeItem('currentUser');
      this.currentUserSubject.next(null);

      return {
        success: true,
        message: 'User registered successfully',
        uid: uid
      };
    } catch (error: any) {
      console.error('Registration error:', error);
      return {
        success: false,
        message: error.message || 'Registration failed'
      };
    }
  }

  async loginUser(email: string, password: string): Promise<{ success: boolean; message: string; user?: UserData }> {
    try {
      // First, try to authenticate with Firebase
      console.log('Attempting Firebase authentication for:', email);
      try {
        const userCredential = await signInWithEmailAndPassword(this.auth, email, password);
        const uid = userCredential.user.uid;
        console.log('Firebase authentication successful. UID:', uid);

        // Now get the user document directly using the UID as document ID
        const userDocRef = doc(this.firestore, 'Registerd', uid);
        const userDocSnap = await getDoc(userDocRef);

        if (!userDocSnap.exists()) {
          console.warn('User UID not found in Registered collection:', uid);
          return {
            success: false,
            message: 'User data not found in database'
          };
        }

        const userData = userDocSnap.data() as UserData;
        console.log('User data retrieved from Firestore:', userData.email);

        // Verify email matches
        if (userData.email !== email) {
          console.warn('Email mismatch. Expected:', email, 'Got:', userData.email);
          return {
            success: false,
            message: 'Email mismatch in user data'
          };
        }

        // Store user data in localStorage and BehaviorSubject
        localStorage.setItem('currentUser', JSON.stringify(userData));
        this.currentUserSubject.next(userData);

        console.log('Login successful for:', email);
        return {
          success: true,
          message: 'Login successful',
          user: userData
        };
      } catch (firebaseError: any) {
        // If Firebase Auth fails, try Firestore-only login as fallback
        console.warn('Firebase authentication failed, trying Firestore fallback:', firebaseError.code);
        if (firebaseError.code === 'auth/invalid-credential' || firebaseError.code === 'auth/user-not-found') {
          console.log('User not in Firebase Auth, checking Firestore directly...');
          return await this.loginWithFirestoreOnly(email, password);
        }
        throw firebaseError;
      }
    } catch (error: any) {
      console.error('Login error:', error);
      const errorMessage = error.code === 'auth/invalid-credential'
        ? 'Invalid email or password'
        : error.message || 'Login failed';
      return {
        success: false,
        message: errorMessage
      };
    }
  }

  async logout(): Promise<void> {
    try {
      await signOut(this.auth);
      localStorage.removeItem('currentUser');
      this.currentUserSubject.next(null);
    } catch (error) {
      console.error('Logout error:', error);
    }
  }

  getCurrentUser(): UserData | null {
    return this.currentUserSubject.value;
  }

  isLoggedIn(): boolean {
    return this.currentUserSubject.value !== null;
  }

  private loadCurrentUser(): void {
    const savedUser = localStorage.getItem('currentUser');
    if (savedUser) {
      try {
        const userData = JSON.parse(savedUser) as UserData;
        this.currentUserSubject.next(userData);
      } catch (error) {
        console.error('Error loading saved user:', error);
        localStorage.removeItem('currentUser');
      }
    }
  }


  async loginWithFirestoreOnly(email: string, password: string): Promise<{ success: boolean; message: string; user?: UserData }> {
    try {
      console.log('Attempting Firestore-only login for:', email);

      // First, find user by email
      const registerdCollection = collection(this.firestore, 'Registerd');
      const q = query(registerdCollection, where('email', '==', email));
      const querySnapshot = await getDocs(q);

      if (querySnapshot.empty) {
        console.warn('User not found in Firestore:', email);
        return {
          success: false,
          message: 'Invalid email or password'
        };
      }

      const userDoc = querySnapshot.docs[0];
      const userData = userDoc.data() as UserData;

      console.log('User found in Firestore:', userData.email);

      // Verify password matches (plain text comparison for Firestore-only users)
      if (userData.password !== password) {
        console.warn('Password mismatch for user:', email);
        return {
          success: false,
          message: 'Invalid email or password'
        };
      }

      console.log('Password verified for:', email);

      // Store user data in localStorage and BehaviorSubject
      localStorage.setItem('currentUser', JSON.stringify(userData));
      this.currentUserSubject.next(userData);

      console.log('Firestore-only login successful for:', email);
      return {
        success: true,
        message: 'Login successful',
        user: userData
      };
    } catch (error: any) {
      console.error('Firestore login error:', error);
      return {
        success: false,
        message: error.message || 'Login failed'
      };
    }
  }
}
