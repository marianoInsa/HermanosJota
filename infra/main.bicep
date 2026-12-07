targetScope = 'resourceGroup'

@description('Azure region for all resources')
param location string = resourceGroup().location

@description('Name prefix for resources')
param prefix string = 'hermanosjota'

@description('GitHub owner/org for OIDC subject')
param githubOwner string = 'marianoInsa'

@description('GitHub repository name for OIDC subject')
param githubRepo string = 'HermanosJota'

@description('Full GHCR image reference for backend')
param backendImage string

@description('Full GHCR image reference for client')
param clientImage string

@secure()
@description('MongoDB Atlas connection string')
param mongoUri string

@secure()
@description('JWT signing secret')
param jwtSecret string

@secure()
@description('Google reCAPTCHA secret key')
param recaptchaSecret string

@description('Google reCAPTCHA public site key')
param recaptchaSiteKey string

@secure()
@description('CARTO Basemaps API key')
param cartoApiKey string = ''

@description('Azure Container Apps secret name for CARTO API key (supplied at deploy time)')
param cartoSecretName string = ''

var hasCartoSecret = !empty(cartoApiKey) && !empty(cartoSecretName)

@description('Minimum backend replicas (keep 1 while in-memory state exists)')
param backendMinReplicas int = 1

@description('Maximum backend replicas (keep 1 while in-memory state exists)')
param backendMaxReplicas int = 1

@description('Minimum client replicas')
param clientMinReplicas int = 0

@description('Maximum client replicas')
param clientMaxReplicas int = 2

resource logWorkspace 'Microsoft.OperationalInsights/workspaces@2023-09-01' = {
  name: '${prefix}-logs'
  location: location
  properties: {
    sku: {
      name: 'PerGB2018'
    }
    retentionInDays: 30
  }
}

resource managedEnv 'Microsoft.App/managedEnvironments@2024-03-01' = {
  name: '${prefix}-env'
  location: location
  properties: {
    appLogsConfiguration: {
      destination: 'log-analytics'
      logAnalyticsConfiguration: {
        customerId: logWorkspace.properties.customerId
        sharedKey: logWorkspace.listKeys().primarySharedKey
      }
    }
    workloadProfiles: [
      {
        name: 'Consumption'
        workloadProfileType: 'Consumption'
      }
    ]
  }
}

resource ghaIdentity 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = {
  name: '${prefix}-gha-oidc'
  location: location
}

resource ficMain 'Microsoft.ManagedIdentity/userAssignedIdentities/federatedIdentityCredentials@2023-01-31' = {
  parent: ghaIdentity
  name: 'github-main'
  properties: {
    issuer: 'https://token.actions.githubusercontent.com'
    subject: 'repo:${githubOwner}/${githubRepo}:ref:refs/heads/main'
    audiences: [
      'api://AzureADTokenExchange'
    ]
  }
}

resource ficProduction 'Microsoft.ManagedIdentity/userAssignedIdentities/federatedIdentityCredentials@2023-01-31' = {
  parent: ghaIdentity
  name: 'github-env-production'
  dependsOn: [
    ficMain
  ]
  properties: {
    issuer: 'https://token.actions.githubusercontent.com'
    subject: 'repo:${githubOwner}/${githubRepo}:environment:Production'
    audiences: [
      'api://AzureADTokenExchange'
    ]
  }
}

var contributorRoleDefinitionId = subscriptionResourceId(
  'Microsoft.Authorization/roleDefinitions',
  'b24988ac-6180-42a0-ab88-20f7382dd24c'
)

resource ghaContributor 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(resourceGroup().id, ghaIdentity.id, 'contributor')
  properties: {
    roleDefinitionId: contributorRoleDefinitionId
    principalId: ghaIdentity.properties.principalId
    principalType: 'ServicePrincipal'
  }
}

resource backendApp 'Microsoft.App/containerApps@2024-03-01' = {
  name: '${prefix}-backend'
  location: location
  properties: {
    managedEnvironmentId: managedEnv.id
    workloadProfileName: 'Consumption'
    configuration: {
      activeRevisionsMode: 'Single'
      // ACA Express lacks internal service discovery; write/admin routes are enforced by JWT/RBAC (verificarToken/verificarRol)
      ingress: {
        external: true
        targetPort: 4000
        transport: 'http'
        allowInsecure: false
      }
      secrets: [
        {
          name: 'mongo-uri'
          value: mongoUri
        }
        {
          name: 'jwt-secret'
          value: jwtSecret
        }
        {
          name: 'recaptcha-secret'
          value: recaptchaSecret
        }
      ]
    }
    template: {
      containers: [
        {
          name: 'backend'
          image: backendImage
          resources: {
            cpu: json('0.25')
            memory: '0.5Gi'
          }
          env: [
            {
              name: 'PORT'
              value: '4000'
            }
            {
              name: 'NODE_ENV'
              value: 'production'
            }
            {
              name: 'CORS_ORIGINS'
              value: 'https://${prefix}-client.${managedEnv.properties.defaultDomain}'
            }
            {
              name: 'MONGO_URI'
              secretRef: 'mongo-uri'
            }
            {
              name: 'JWT_SECRET'
              secretRef: 'jwt-secret'
            }
            {
              name: 'RECAPTCHA_SECRET'
              secretRef: 'recaptcha-secret'
            }
          ]
          probes: [
            {
              type: 'Readiness'
              httpGet: {
                path: '/health'
                port: 4000
              }
              initialDelaySeconds: 5
              periodSeconds: 10
              failureThreshold: 6
            }
            {
              type: 'Liveness'
              httpGet: {
                path: '/health'
                port: 4000
              }
              initialDelaySeconds: 15
              periodSeconds: 30
              failureThreshold: 3
            }
          ]
        }
      ]
      scale: {
        minReplicas: backendMinReplicas
        maxReplicas: backendMaxReplicas
      }
    }
  }
}

resource clientApp 'Microsoft.App/containerApps@2024-03-01' = {
  name: '${prefix}-client'
  location: location
  properties: {
    managedEnvironmentId: managedEnv.id
    workloadProfileName: 'Consumption'
    configuration: {
      activeRevisionsMode: 'Single'
      ingress: {
        external: true
        targetPort: 8080
        transport: 'http'
        allowInsecure: false
      }
      secrets: hasCartoSecret
        ? [
            {
              name: cartoSecretName
              value: cartoApiKey
            }
          ]
        : []
    }
    template: {
      containers: [
        {
          name: 'client'
          image: clientImage
          resources: {
            cpu: json('0.25')
            memory: '0.5Gi'
          }
          env: concat(
            [
              {
                name: 'BACKEND_URL'
                value: 'https://${backendApp.properties.configuration.ingress.fqdn}'
              }
              {
                name: 'REACT_APP_API_URL'
                value: '/api'
              }
              {
                name: 'REACT_APP_RECAPTCHA_SITE_KEY'
                value: recaptchaSiteKey
              }
            ],
            hasCartoSecret
              ? [
                  {
                    name: 'REACT_APP_CARTO_API_KEY'
                    secretRef: cartoSecretName
                  }
                ]
              : []
          )
          probes: [
            {
              type: 'Readiness'
              httpGet: {
                path: '/health'
                port: 8080
              }
              initialDelaySeconds: 5
              periodSeconds: 10
              failureThreshold: 6
            }
            {
              type: 'Liveness'
              httpGet: {
                path: '/env-config.js'
                port: 8080
              }
              initialDelaySeconds: 10
              periodSeconds: 30
              failureThreshold: 3
            }
          ]
        }
      ]
      scale: {
        minReplicas: clientMinReplicas
        maxReplicas: clientMaxReplicas
      }
    }
  }
}

output clientUrl string = 'https://${clientApp.properties.configuration.ingress.fqdn}'
output backendFqdn string = backendApp.properties.configuration.ingress.fqdn
output oidcClientId string = ghaIdentity.properties.clientId
output oidcPrincipalId string = ghaIdentity.properties.principalId
output environmentName string = managedEnv.name
