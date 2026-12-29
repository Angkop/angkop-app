import { ApolloClient, HttpLink, InMemoryCache } from '@apollo/client'
import { API_URL } from '@/constants/api'
import { authedFetch } from './authed-fetch'

export const apolloClient = new ApolloClient({
  link: new HttpLink({ uri: `${API_URL}/graphql`, fetch: authedFetch }),
  cache: new InMemoryCache()
})
