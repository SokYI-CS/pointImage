import React from 'react'
import Navbar from './Components/Navbar'
import ImageUpload from './Components/ImageUpload'

const HomePages = () => {
  return (
    <>
      <Navbar />
      <main className='container mx-auto mt-4'>
        <ImageUpload />
      </main>
    </>
  )
}

export default HomePages