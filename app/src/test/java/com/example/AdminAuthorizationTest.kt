package com.example

import com.example.ui.isAuthorizedAdminEmail
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class AdminAuthorizationTest {

    @Test
    fun `only verified krishpatil1625 gmail is authorized as admin`() {
        assertTrue(isAuthorizedAdminEmail("krishpatil1625@gmail.com", isEmailVerified = true))
        assertTrue(isAuthorizedAdminEmail("KrishPatil1625@gmail.com", isEmailVerified = true))
        assertTrue(isAuthorizedAdminEmail("  krishpatil1625@gmail.com  ", isEmailVerified = true))
    }

    @Test
    fun `unverified or other emails are denied admin access`() {
        assertFalse(isAuthorizedAdminEmail("krishpatil1625@gmail.com", isEmailVerified = false))
        assertFalse(isAuthorizedAdminEmail("other@gmail.com", isEmailVerified = true))
        assertFalse(isAuthorizedAdminEmail("krishpatil1625+alias@gmail.com", isEmailVerified = true))
        assertFalse(isAuthorizedAdminEmail("", isEmailVerified = true))
        assertFalse(isAuthorizedAdminEmail(null, isEmailVerified = true))
    }
}
